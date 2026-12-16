import type { DiscountType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";

/**
 * Offres affichables dans une newsletter : uniquement celles réellement actives au moment du rendu
 * (promotions de la boutique, codes de réduction, livraison offerte lue dans les tarifs de livraison).
 * Rien n'est inventé : une offre expirée ou désactivée disparaît d'elle-même de l'e-mail.
 */
export type OfferLine = { id: string; kind: "promotion" | "coupon"; type: DiscountType; title: string; detail: string; code: string | null; endsAt: Date | null; href: string; minSubtotalCents: number | null };
export type ShippingOffer = { priceCents: number; freeAboveCents: number | null } | null;

export function discountLabel(type: DiscountType, value: number) {
  if (type === "PERCENT") return `−${(value / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
  if (type === "FIXED") return `−${formatEuros(value)}`;
  return "Livraison offerte";
}

const livePromotion = (now: Date): Prisma.PromotionWhereInput => ({ isActive: true, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] });
const liveCoupon = (now: Date): Prisma.CouponWhereInput => ({ isActive: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] });

/** Promotions et codes actifs, proposés au choix dans l'administration. */
export async function listActiveOffers(now = new Date()) {
  const [promotions, coupons] = await Promise.all([
    db.promotion.findMany({ where: livePromotion(now), orderBy: [{ isFeatured: "desc" }, { startsAt: "desc" }], select: { id: true, name: true, description: true, type: true, value: true, endsAt: true, badgeLabel: true, _count: { select: { products: true } } } }),
    db.coupon.findMany({ where: liveCoupon(now), orderBy: { createdAt: "desc" }, select: { id: true, code: true, description: true, type: true, value: true, minSubtotalCents: true, maxUses: true, usedCount: true, endsAt: true } }),
  ]);
  return { promotions, coupons: coupons.filter((c) => c.maxUses == null || c.usedCount < c.maxUses) };
}

const until = (d: Date | null) => (d ? ` · jusqu'au ${formatDate(d)}` : "");

/**
 * Offres choisies pour une campagne, revérifiées : seules les offres explicitement cochées (identifiants
 * enregistrés sur la campagne) ET encore actives sont rendues. Aucune offre n'est ajoutée d'office.
 * Un code « livraison offerte » est présenté par rapport au seuil général de livraison gratuite.
 */
export async function loadCampaignOffers(promotionIds: string[], couponIds: string[], now = new Date(), shipping: ShippingOffer = null): Promise<OfferLine[]> {
  if (!promotionIds.length && !couponIds.length) return [];
  const [promos, coupons] = await Promise.all([
    promotionIds.length ? db.promotion.findMany({ where: { AND: [livePromotion(now), { id: { in: promotionIds } }] } }) : [],
    couponIds.length ? db.coupon.findMany({ where: { AND: [liveCoupon(now), { id: { in: couponIds } }] } }) : [],
  ]);
  const lines: OfferLine[] = [];
  for (const id of promotionIds) {
    const p = promos.find((x) => x.id === id);
    if (p) lines.push({ id: p.id, kind: "promotion", type: p.type, minSubtotalCents: null, title: p.badgeLabel || p.name, detail: `${discountLabel(p.type, p.value)} sur une sélection de produits${until(p.endsAt)}${p.description ? ` — ${p.description}` : ""}`, code: null, endsAt: p.endsAt, href: "/promotions" });
  }
  for (const id of couponIds) {
    const c = coupons.find((x) => x.id === id);
    if (!c || (c.maxUses != null && c.usedCount >= c.maxUses)) continue;
    const min = c.minSubtotalCents ? ` dès ${formatEuros(c.minSubtotalCents)} d'achat` : "";
    const vsGeneral = c.type === "FREE_SHIPPING" && shipping?.freeAboveCents != null && (c.minSubtotalCents ?? 0) < shipping.freeAboveCents ? ` avec ce code (au lieu de ${formatEuros(shipping.freeAboveCents)} sans code)` : "";
    lines.push({ id: c.id, kind: "coupon", type: c.type, minSubtotalCents: c.minSubtotalCents, title: c.description || `Code ${c.code}`, detail: `${discountLabel(c.type, c.value)}${min}${vsGeneral}${until(c.endsAt)}, à saisir dans le panier`, code: c.code, endsAt: c.endsAt, href: "/panier" });
  }
  return lines;
}

/** Tarif de livraison France actif (prix et seuil de gratuité), tel qu'appliqué au panier. */
export async function shippingOffer(): Promise<ShippingOffer> {
  const rate = await db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" } }, orderBy: [{ position: "asc" }, { priceCents: "asc" }], select: { priceCents: true, freeAboveCents: true } });
  return rate ?? null;
}
