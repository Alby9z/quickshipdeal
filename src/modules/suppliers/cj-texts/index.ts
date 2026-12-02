/**
 * Fiches françaises des produits trouvés par l'enrichissement CJ, rédigées et relues à partir des
 * données CJ réelles (titre, description, options, poids) : rien n'est inventé.
 * Une entrée par pid CJ :
 * - name / short / description : textes français ;
 * - category : slug de sous-catégorie si le produit doit être déplacé ;
 * - hold : raison de le laisser en brouillon ;
 * - reject : raison de l'écarter (hors sujet, doublon, information insuffisante) : le brouillon est retiré.
 */
export type CjText = { name?: string; short?: string; description?: string; category?: string; hold?: string; reject?: string };

import { B001 } from "./b001";
import { B002 } from "./b002";
import { B003 } from "./b003";
import { B004 } from "./b004";
import { B005 } from "./b005";
import { B006 } from "./b006";
import { B007 } from "./b007";
import { B008 } from "./b008";
import { B009 } from "./b009";
import { B010 } from "./b010";
import { B011 } from "./b011";
import { B012 } from "./b012";
import { B013 } from "./b013";
import { B014 } from "./b014";
import { B015 } from "./b015";
import { B016 } from "./b016";
import { B017 } from "./b017";
import { B018 } from "./b018";
import { B019 } from "./b019";
import { B020 } from "./b020";
import { B021 } from "./b021";
import { B022 } from "./b022";
import { B023 } from "./b023";
import { B024 } from "./b024";
import { B025 } from "./b025";
import { B026 } from "./b026";
import { B027 } from "./b027";
import { B028 } from "./b028";
import { B029 } from "./b029";
import { B030 } from "./b030";
import { B031 } from "./b031";

const modules: Record<string, CjText>[] = [B001, B002, B003, B004, B005, B006, B007, B008, B009, B010, B011, B012, B013, B014, B015, B016, B017, B018, B019, B020, B021, B022, B023, B024, B025, B026, B027, B028, B029, B030, B031];

export const CJ_TEXTS: Record<string, CjText> = Object.assign({}, ...modules);
