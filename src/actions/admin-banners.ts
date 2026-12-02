"use server";

import { adminAction, bool, optStr, str } from "@/lib/admin-action";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { safeBannerLink } from "@/modules/banners/service";
import { parseParisLocal } from "@/lib/paris-time";

const PATHS = ["/admin/bandeaux", "/"];

export const saveBannerAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id") || null;
  const message = str(f, "message");
  if (message.length < 3 || message.length > 140) throw new AppError("Message de 3 à 140 caractères.");
  const startsAt = parseParisLocal(str(f, "startsAt"));
  const endsAt = parseParisLocal(str(f, "endsAt"));
  if (startsAt && endsAt && endsAt <= startsAt) throw new AppError("La fin doit être postérieure au début.");
  const data = {
    message, linkUrl: safeBannerLink(str(f, "linkUrl")), linkLabel: optStr(f, "linkLabel"),
    productId: optStr(f, "productId"), categoryId: optStr(f, "categoryId"),
    startsAt, endsAt, isActive: bool(f, "isActive"), position: Math.max(0, Math.trunc(Number(str(f, "position")) || 0)),
  };
  const b = id ? await db.announcementBanner.update({ where: { id }, data }) : await db.announcementBanner.create({ data });
  await audit({ actorId: user.id, action: id ? "banner.update" : "banner.create", entityType: "AnnouncementBanner", entityId: b.id, changes: { message, isActive: data.isActive } });
  return { message: "Bandeau enregistré", revalidate: PATHS };
});

export const toggleBannerAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const isActive = str(f, "isActive") === "1";
  await db.announcementBanner.update({ where: { id }, data: { isActive } });
  await audit({ actorId: user.id, action: isActive ? "banner.activate" : "banner.deactivate", entityType: "AnnouncementBanner", entityId: id });
  return { message: isActive ? "Bandeau activé" : "Bandeau désactivé", revalidate: PATHS };
});

export const deleteBannerAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  await db.announcementBanner.delete({ where: { id } });
  await audit({ actorId: user.id, action: "banner.delete", entityType: "AnnouncementBanner", entityId: id });
  return { message: "Bandeau supprimé", revalidate: PATHS };
});

/** Crée les 4 messages d'exemple, désactivés : rien n'apparaît en boutique sans activation. */
export const seedBannersAction = adminAction("promotion:write", async (user) => {
  if (await db.announcementBanner.count()) throw new AppError("Des bandeaux existent déjà.");
  await db.announcementBanner.createMany({
    data: [
      { message: "Découvrez nos offres du moment", linkUrl: "/promotions", linkLabel: "Voir les offres", position: 1, isActive: false },
      { message: "Promotions en cours sur une sélection de produits", linkUrl: "/promotions", linkLabel: "J'en profite", position: 2, isActive: false },
      { message: "Nouveautés disponibles", linkUrl: "/nouveautes", linkLabel: "Découvrir", position: 3, isActive: false },
      { message: "Livraison offerte dès {seuil} d'achat en France", linkUrl: "/livraison", linkLabel: "En savoir plus", position: 4, isActive: false },
    ],
  });
  await audit({ actorId: user.id, action: "banner.seed", entityType: "AnnouncementBanner", entityId: "examples" });
  return { message: "4 bandeaux d'exemple créés (désactivés)", revalidate: PATHS };
});
