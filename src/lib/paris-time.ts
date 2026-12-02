/**
 * Saisie « datetime-local » de l'administration interprétée à l'heure de Paris,
 * quel que soit le fuseau du serveur (les fonctions Vercel tournent en UTC).
 */
const TZ = "Europe/Paris";

function offsetMinutes(at: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** "2026-12-24T18:00" (heure de Paris) → Date. Chaîne vide → null. */
export function parseParisLocal(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  const first = guess - offsetMinutes(new Date(guess)) * 60_000;
  return new Date(guess - offsetMinutes(new Date(first)) * 60_000);
}

/** Date → valeur « datetime-local » à l'heure de Paris. */
export function toParisLocal(d: Date | null | undefined): string {
  if (!d) return "";
  return new Date(d.getTime() + offsetMinutes(d) * 60_000).toISOString().slice(0, 16);
}
