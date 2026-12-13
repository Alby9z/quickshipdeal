import { cache } from "react";
import { getSetting } from "@/modules/settings/service";
import { isChristmasSeason } from "./christmas";

/** État de l'habillage de Noël pour la requête en cours (réglage illisible = pas de décor, jamais d'erreur). */
export const getChristmas = cache(async () => {
  try {
    const s = await getSetting("seasonal");
    const active = isChristmasSeason(s);
    return { active, snow: active && s.snow };
  } catch {
    return { active: false, snow: false };
  }
});
