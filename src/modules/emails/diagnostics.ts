import "server-only";
import { resolveCname, resolveTxt, resolveMx } from "node:dns/promises";
import { env } from "@/lib/env";
import { siteUrl } from "@/lib/env";
import { resendClient } from "@/integrations/resend/client";
import { sendEmail } from "./service";
import type { EmailPayloads, EmailType } from "./templates";

type Check = { ok: boolean; value: string | null; expected: string };

async function txt(name: string) {
  try {
    return (await resolveTxt(name)).map((r) => r.join(""));
  } catch {
    return [];
  }
}

/** Adresse d'expédition → domaine (« Boutique <contact@exemple.fr> » → exemple.fr). */
export function senderDomain(from: string | undefined) {
  const m = from?.match(/@([A-Za-z0-9.-]+\.[A-Za-z]{2,})>?\s*$/);
  return m?.[1]?.toLowerCase() ?? null;
}

/**
 * Diagnostic réel du domaine d'expédition : statut du domaine chez Resend + enregistrements DNS
 * SPF (sous-domaine d'envoi « send »), DKIM (resend._domainkey) et DMARC. Lecture seule.
 */
export async function emailDiagnostics() {
  const from = env().EMAIL_FROM;
  const domain = senderDomain(from);
  const configured = Boolean(env().RESEND_API_KEY && from);
  let resend: { status: string; region?: string } | { error: string } | null = null;
  const c = resendClient();
  if (c && domain) {
    try {
      const { data, error } = await c.domains.list();
      if (error) resend = { error: error.message };
      else {
        const d = data?.data?.find((x) => x.name.toLowerCase() === domain);
        resend = d ? { status: d.status, region: d.region } : { error: `Domaine ${domain} absent du compte Resend` };
      }
    } catch (e) {
      resend = { error: (e as Error).message };
    }
  }
  let dns: { spf: Check; dkim: Check; dmarc: Check; mx: Check } | null = null;
  if (domain) {
    const [spf, dkim, dmarc] = await Promise.all([txt(`send.${domain}`), txt(`resend._domainkey.${domain}`), txt(`_dmarc.${domain}`)]);
    const mx = await resolveMx(`send.${domain}`).catch(() => []);
    // Nouvelle infrastructure Resend : « send » est un CNAME vers *.rmta.net (SPF et MX hébergés par Resend).
    const cname = await resolveCname(`send.${domain}`).catch(() => [] as string[]);
    const spfRec = spf.find((r) => r.startsWith("v=spf1")) ?? null;
    const dkimRec = dkim.find((r) => r.includes("p=")) ?? null;
    // DMARC : à défaut d'enregistrement sur le sous-domaine d'envoi, la politique du domaine parent s'applique.
    const parent = domain.split(".").slice(1).join(".");
    const parentDmarc = parent.includes(".") ? await txt(`_dmarc.${parent}`) : [];
    const dmarcRec = dmarc.find((r) => r.startsWith("v=DMARC1")) ?? parentDmarc.find((r) => r.startsWith("v=DMARC1")) ?? null;
    dns = {
      spf: { ok: Boolean(spfRec && /include:|redirect=/.test(spfRec)), value: [cname.length ? `CNAME ${cname.join(", ")}` : null, spfRec].filter(Boolean).join(" → ") || null, expected: `send.${domain} : CNAME Resend (…rmta.net) ou TXT v=spf1 include:amazonses.com ~all` },
      dkim: { ok: Boolean(dkimRec), value: dkimRec ? `${dkimRec.slice(0, 40)}…` : null, expected: `TXT resend._domainkey.${domain} (clé fournie par Resend)` },
      dmarc: { ok: Boolean(dmarcRec), value: dmarcRec, expected: `TXT _dmarc.${domain} → v=DMARC1; p=none; rua=mailto:…` },
      mx: { ok: mx.some((m) => /amazonses\.com|rmta\.net/.test(m.exchange)), value: mx.map((m) => m.exchange).join(", ") || null, expected: `MX send.${domain} → serveur de retour Resend (…rmta.net ou amazonses.com)` },
    };
  }
  return { configured, from: from ?? null, domain, resend, dns };
}

/** Exemples réalistes mais fictifs, uniquement pour l'aperçu envoyé à l'administrateur. */
function samples(): Partial<{ [K in EmailType]: EmailPayloads[K] }> {
  const s = siteUrl();
  const order = { number: "TEST-0001", totalCents: 5380, shippingCents: 490, discountCents: 0, items: [{ name: "Article d'exemple", quantity: 2, lineTotalCents: 4890 }], trackingUrl: `${s}/suivi-commande` };
  return {
    verify_email: { name: "Client test", url: `${s}/connexion` },
    welcome: { name: "Client test" },
    reset_password: { name: "Client test", url: `${s}/mot-de-passe-oublie` },
    order_confirmation: { order },
    payment_confirmed: { order },
    payment_failed: { orderNumber: "TEST-0001", retryUrl: `${s}/panier` },
    order_shipped: { orderNumber: "TEST-0001", carrier: "Transporteur d'exemple", trackingNumber: "EXEMPLE123456", carrierUrl: null, trackingUrl: `${s}/suivi-commande` },
    tracking_update: { orderNumber: "TEST-0001", status: "En transit", description: "Colis en transit (exemple)", trackingUrl: `${s}/suivi-commande` },
    order_delivered: { orderNumber: "TEST-0001", trackingUrl: `${s}/suivi-commande` },
    delivery_delayed: { orderNumber: "TEST-0001", trackingNumber: "EXEMPLE123456", trackingUrl: `${s}/suivi-commande` },
    invoice_available: { orderNumber: "TEST-0001", invoiceNumber: "F-TEST-0001", url: `${s}/compte/commandes` },
    order_cancelled: { orderNumber: "TEST-0001", reason: "Exemple d'annulation" },
    contact_received: { name: "Client test", subject: "Question d'exemple", ticketNumber: "T-TEST-1" },
    support_reply: { ticketNumber: "T-TEST-1", subject: "Question d'exemple", message: "Bonjour,\nCeci est un exemple de réponse du support.", url: `${s}/compte/support` },
    newsletter_confirm: { url: `${s}/newsletter` },
    newsletter_welcome: { preferencesUrl: `${s}/newsletter`, unsubscribeUrl: `${s}/newsletter` },
    refund_confirmed: { orderNumber: "TEST-0001", amountCents: 2445 },
    return_received: { returnNumber: "R-TEST-1", orderNumber: "TEST-0001" },
    return_update: { returnNumber: "R-TEST-1", orderNumber: "TEST-0001", status: "Acceptée", message: "Exemple de message de l'équipe.", url: `${s}/compte/retours` },
    security_alert: { name: "Client test", event: "2fa_enabled", at: new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) },
    admin_alert: { title: "Alerte d'exemple", body: "Ceci est un e-mail de test.", url: `${s}/admin` },
  };
}

/** Envoie un exemplaire de chaque e-mail transactionnel à l'adresse de l'administrateur (test réel du fournisseur). */
export async function sendTestEmails(to: string) {
  const stamp = Date.now();
  const out: { type: string; status: string; error?: string | null }[] = [];
  for (const [type, data] of Object.entries(samples())) {
    const log = await sendEmail({ type: type as EmailType, to, data: data as never, idempotencyKey: `test:${type}:${stamp}` });
    out.push({ type, status: log?.status ?? "BLOQUÉ", error: log?.error });
  }
  return out;
}
