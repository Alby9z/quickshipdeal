import { logger } from "@/lib/logger";
import { notifyAdmins } from "@/modules/audit/service";
import { getSetting, setSetting, type CjSettings } from "@/modules/settings/service";

/**
 * Taux USD → EUR automatique, à partir du taux de référence quotidien de la Banque centrale
 * européenne (publié vers 16 h, jours ouvrés). Le taux ne sert qu'à convertir les prix d'achat CJ :
 * aucun prix de vente n'est modifié par ce changement.
 *
 * Garde-fous :
 * - taux hors de [0,5 ; 1,5] EUR pour 1 USD : refusé (réponse incohérente) ;
 * - écart de plus de 10 % avec le taux en place : refusé, l'administrateur est prévenu ;
 * - écart de moins de 0,5 % : on garde le taux en place (évite de recalculer tous les coûts chaque jour
 *   pour quelques centimes et d'inonder l'historique) ;
 * - erreur réseau ou format : le dernier taux enregistré reste utilisé (repli), l'erreur est mémorisée,
 *   et l'administrateur est prévenu si le taux n'a pas pu être vérifié depuis plus de 4 jours.
 */
export const ECB_DAILY_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const FX_SOURCE = "BCE (taux de référence quotidien)";
const MIN_RATE = 0.5;
const MAX_RATE = 1.5;
const MAX_JUMP = 0.1;
const MIN_MOVE = 0.005;
const CHECK_EVERY_MS = 6 * 3600_000;
const STALE_ALERT_MS = 4 * 24 * 3600_000;

/** Extrait du XML de la BCE le cours EUR → USD et sa date, puis l'inverse (USD → EUR, 4 décimales). */
export function parseEcbUsdToEur(xml: string): { rate: number; date: string } {
  const usd = /currency=['"]USD['"]\s+rate=['"]([0-9.]+)['"]/.exec(xml);
  const time = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml);
  const eurToUsd = usd ? Number(usd[1]) : NaN;
  if (!Number.isFinite(eurToUsd) || eurToUsd <= 0 || !time) throw new Error("Réponse BCE illisible (cours USD ou date absents)");
  return { rate: Math.round((1 / eurToUsd) * 10_000) / 10_000, date: time[1] ?? "" };
}

export type FxDecision =
  | { action: "update"; rate: number }
  | { action: "keep"; reason: string }
  | { action: "reject"; reason: string };

/** Décide si le nouveau taux remplace le taux en place (fonction pure, testée). */
export function decideFxUpdate(current: number | null, next: number): FxDecision {
  if (!Number.isFinite(next) || next < MIN_RATE || next > MAX_RATE) return { action: "reject", reason: `taux ${next} hors de l'intervalle plausible` };
  if (current == null) return { action: "update", rate: next };
  const move = Math.abs(next - current) / current;
  if (move > MAX_JUMP) return { action: "reject", reason: `écart de ${(move * 100).toFixed(1)} % avec le taux en place (${current})` };
  if (move < MIN_MOVE) return { action: "keep", reason: `écart de ${(move * 100).toFixed(2)} %, inférieur au seuil de mise à jour` };
  return { action: "update", rate: next };
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export type FxRefreshResult =
  | { status: "disabled" | "recent" }
  | { status: "updated"; from: number | null; to: number; date: string }
  | { status: "kept"; rate: number | null; reason: string }
  | { status: "rejected" | "error"; rate: number | null; reason: string };

/** Rafraîchit le taux si le mode automatique est actif et que la dernière vérification date de plus de 6 h. */
export async function refreshUsdToEurRate(opts: { fetcher?: Fetcher; now?: Date; force?: boolean } = {}): Promise<FxRefreshResult> {
  const now = opts.now ?? new Date();
  const cj = await getSetting("cj");
  if (!cj.rateAuto) return { status: "disabled" };
  if (!opts.force && cj.rateCheckedAt && now.getTime() - new Date(cj.rateCheckedAt).getTime() < CHECK_EVERY_MS) return { status: "recent" };

  const save = (patch: Partial<CjSettings>) => setSetting("cj", { ...cj, rateCheckedAt: now.toISOString(), ...patch });
  try {
    const res = await (opts.fetcher ?? fetch)(ECB_DAILY_URL, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!res.ok) throw new Error(`BCE : HTTP ${res.status}`);
    const { rate, date } = parseEcbUsdToEur(await res.text());
    const decision = decideFxUpdate(cj.usdToEurRate, rate);
    if (decision.action === "update") {
      await save({ usdToEurRate: decision.rate, previousUsdToEurRate: cj.usdToEurRate, rateUpdatedAt: now.toISOString(), rateSource: `${FX_SOURCE} du ${date}`, rateLastError: null });
      await notifyAdmins({
        level: "info",
        type: "fx_rate_updated",
        title: `Taux USD → EUR mis à jour : ${cj.usdToEurRate ?? "—"} → ${decision.rate}`,
        body: `Source : ${FX_SOURCE} du ${date}. Les prix d'achat CJ sont recalculés au fil des synchronisations (sans alerte par produit quand seul le taux explique l'écart) ; les prix de vente ne changent pas.`,
        link: "/admin/fournisseurs",
      }).catch(() => undefined);
      return { status: "updated", from: cj.usdToEurRate, to: decision.rate, date };
    }
    if (decision.action === "keep") {
      await save({ rateLastError: null });
      return { status: "kept", rate: cj.usdToEurRate, reason: decision.reason };
    }
    await save({ rateLastError: `Taux BCE refusé : ${decision.reason}` });
    await notifyAdmins({
      level: "warning",
      type: "fx_rate_rejected",
      title: "Taux USD → EUR automatique refusé",
      body: `Le taux BCE du ${date} (${rate}) a été écarté : ${decision.reason}. Le taux en place (${cj.usdToEurRate ?? "aucun"}) reste utilisé. Vérifiez-le dans l'administration.`,
      link: "/admin/fournisseurs",
    }).catch(() => undefined);
    return { status: "rejected", rate: cj.usdToEurRate, reason: decision.reason };
  } catch (e) {
    const reason = (e as Error).message.slice(0, 200);
    logger.warn({ err: reason }, "Taux USD → EUR : échec de la mise à jour, dernier taux conservé");
    const lastOk = cj.rateUpdatedAt ? new Date(cj.rateUpdatedAt).getTime() : 0;
    const lastAlert = cj.rateAlertedAt ? new Date(cj.rateAlertedAt).getTime() : 0;
    // Une alerte par jour au plus, seulement quand le taux en place est ancien.
    const alert = now.getTime() - lastOk > STALE_ALERT_MS && now.getTime() - lastAlert > 20 * 3600_000;
    await save({ rateLastError: reason, ...(alert ? { rateAlertedAt: now.toISOString() } : {}) }).catch(() => undefined);
    if (alert) {
      await notifyAdmins({
        level: "warning",
        type: "fx_rate_stale",
        title: "Taux USD → EUR non mis à jour depuis plus de 4 jours",
        body: `Dernière erreur : ${reason}. Le taux en place (${cj.usdToEurRate ?? "aucun"}) reste utilisé.`,
        link: "/admin/fournisseurs",
      }).catch(() => undefined);
    }
    return { status: "error", rate: cj.usdToEurRate, reason };
  }
}
