"use server";

import { adminAction, bool, str } from "@/lib/admin-action";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { parseParisLocal } from "@/lib/paris-time";
import { audit } from "@/modules/audit/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { CHRISTMAS_COUPONS } from "@/modules/seasonal/coupons";

const PUBLIC_PATHS = ["/", "/noel", "/admin/noel"];
const endOfChristmas = () => parseParisLocal(`${new Date().getFullYear()}-12-26T23:59`);

/** Réglage de l'habillage de Noël (activation, période, neige). */
export const saveSeasonalAction = adminAction("promotion:write", async (user, f) => {
  const md = (k: string) => {
    const v = str(f, k);
    if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) throw new AppError("Dates au format MM-JJ, par exemple 12-01.");
    return v;
  };
  const current = await getSetting("seasonal");
  const next = { ...current, christmasEnabled: bool(f, "christmasEnabled"), snow: bool(f, "snow"), christmasStart: md("christmasStart"), christmasEnd: md("christmasEnd") };
  await setSetting("seasonal", next, user.id);
  await audit({ actorId: user.id, action: "settings.seasonal", entityType: "AppSetting", entityId: "seasonal", changes: next });
  return { message: next.christmasEnabled ? "Habillage de Noël enregistré" : "Habillage de Noël désactivé", revalidate: PUBLIC_PATHS };
});

/** Crée les codes promo de Noël manquants, tous DÉSACTIVÉS, valables jusqu'au 26 décembre 23 h 59 (Paris). */
export const seedChristmasCouponsAction = adminAction("promotion:write", async (user) => {
  const existing = new Set((await db.coupon.findMany({ where: { code: { in: CHRISTMAS_COUPONS.map((c) => c.code) } }, select: { code: true } })).map((c) => c.code));
  const missing = CHRISTMAS_COUPONS.filter((c) => !existing.has(c.code));
  if (missing.length === 0) throw new AppError("Les codes de Noël existent déjà (voir Coupons).");
  const endsAt = endOfChristmas();
  await db.coupon.createMany({
    data: missing.map((c) => ({ code: c.code, description: c.description, type: c.type, value: c.value, minSubtotalCents: c.minSubtotalCents, maxUsesPerCustomer: c.maxUsesPerCustomer, endsAt, isActive: false })),
  });
  await audit({ actorId: user.id, action: "coupon.seed_christmas", entityType: "Coupon", entityId: missing.map((c) => c.code).join(","), changes: { isActive: false } });
  return { message: `${missing.length} code(s) créé(s), désactivés : ${missing.map((c) => c.code).join(", ")}. Activez-les dans Coupons après relecture.`, revalidate: ["/admin/noel", "/admin/coupons"] };
});

/** Crée les bandeaux de Noël (désactivés) qui annoncent les codes. À activer en même temps que les codes. */
export const seedChristmasBannersAction = adminAction("promotion:write", async (user) => {
  const messages = [
    { message: "🎁 Code NOEL5 : 5 € offerts dès 49 € d'achat", linkUrl: "/noel", linkLabel: "Idées cadeaux", position: 0 },
    { message: "🎄 Code NOEL10 : −10 % dès 79 € d'achat", linkUrl: "/noel", linkLabel: "J'en profite", position: 1 },
  ];
  const existing = new Set((await db.announcementBanner.findMany({ where: { message: { in: messages.map((m) => m.message) } }, select: { message: true } })).map((b) => b.message));
  const missing = messages.filter((m) => !existing.has(m.message));
  if (missing.length === 0) throw new AppError("Les bandeaux de Noël existent déjà (voir Bandeaux défilants).");
  const endsAt = endOfChristmas();
  await db.announcementBanner.createMany({ data: missing.map((m) => ({ ...m, endsAt, isActive: false })) });
  await audit({ actorId: user.id, action: "banner.seed_christmas", entityType: "AnnouncementBanner", entityId: "noel" });
  return { message: `${missing.length} bandeau(x) de Noël créé(s), désactivés.`, revalidate: ["/admin/noel", "/admin/bandeaux"] };
});
