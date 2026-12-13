import type { SeasonalSettings } from "@/modules/settings/service";

/** Date du jour à Paris, au format MM-JJ, et année. */
export function parisMonthDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { md: `${get("month")}-${get("day")}`, year: Number(get("year")), month: Number(get("month")), day: Number(get("day")) };
}

/** Période de Noël active ? Gère une période à cheval sur deux années (ex. 12-01 → 01-06). */
export function isChristmasSeason(s: Pick<SeasonalSettings, "christmasEnabled" | "christmasStart" | "christmasEnd">, now = new Date()) {
  if (!s.christmasEnabled) return false;
  const { md } = parisMonthDay(now);
  return s.christmasStart <= s.christmasEnd ? md >= s.christmasStart && md <= s.christmasEnd : md >= s.christmasStart || md <= s.christmasEnd;
}

/** Jours restants avant le 25 décembre (0 le jour de Noël, null après). */
export function daysUntilChristmas(now = new Date()): number | null {
  const { year, month, day } = parisMonthDay(now);
  const today = Date.UTC(year, month - 1, day);
  const xmas = Date.UTC(year, 11, 25);
  const diff = Math.round((xmas - today) / 86_400_000);
  return diff >= 0 ? diff : null;
}

/** Mots-clés (minuscules, recherche insensible à la casse) qui désignent un produit de Noël ou un coffret cadeau. */
export const CHRISTMAS_KEYWORDS = ["noël", "noel", "christmas", "xmas", "sapin", "guirlande", "renne", "flocon", "bonhomme de neige", "père noël", "calendrier de l'avent"];
export const GIFT_KEYWORDS = ["coffret", "cadeau", "gift", "set de", "lot de"];
