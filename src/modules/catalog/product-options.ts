/**
 * Fiche produit : construction des options (couleur, taille, modèle…), des variantes achetables et de la galerie,
 * puis logique de sélection côté client. Module pur (aucun accès base) : utilisé par la page serveur et le composant client.
 *
 * Les données CJ n'ont pas toutes la même forme : options { Color, Size }, option unique { Variante: "Red-XL" },
 * options absentes, clés différentes d'une variante à l'autre, photo de variante présente ou non.
 * On ne suppose donc rien : si les options ne permettent pas un choix fiable par axe, chaque variante devient
 * un choix direct (axe unique « Option »), ce qui garantit que chaque bouton correspond à une vraie variante.
 */
import type { AvailabilityStatus } from "@prisma/client";
import { frenchOptionName, frenchOptionValue } from "@/modules/suppliers/variant-labels";

export const SINGLE_AXIS = "__variante";
const MAX_QTY = 20;

export type GalleryImage = { url: string; alt: string };
export type AxisValue = { value: string; label: string; image: number | null };
export type OptionAxis = { key: string; label: string; values: AxisValue[]; visual: boolean };
export type BuyVariant = {
  id: string;
  label: string;
  options: Record<string, string>;
  unitCents: number;
  compareAtCents: number | null;
  discountPercent: number | null;
  availability: AvailabilityStatus;
  available: boolean;
  maxQty: number;
  stockHint: string | null;
  image: number | null;
};
export type ProductOptions = { images: GalleryImage[]; axes: OptionAxis[]; variants: BuyVariant[] };

export type VariantInput = {
  id: string;
  name: string;
  options: unknown;
  priceCents: number | null;
  availability: AvailabilityStatus;
  /** Quantité vendable connue (inventaire boutique ou stock fournisseur), null si inconnue. */
  stock: number | null;
  /** Photo propre à la variante (ex. variantImage CJ), null si absente. */
  imageUrl: string | null;
  /** Prix effectif de la variante (promotions la concernant comprises), calculé par l'appelant. */
  price?: { unitCents: number; compareAtCents: number | null; discountPercent: number | null };
};
export type ProductInput = {
  name: string;
  availability: AvailabilityStatus;
  price: { unitCents: number; compareAtCents: number | null; discountPercent: number | null };
  stock: number | null;
  images: GalleryImage[];
  variants: VariantInput[];
};

/** Photo propre à une variante, lue dans les données fournisseur (import CJ : `image`, API brute : `variantImage`). */
export function variantImageFromRaw(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const url = typeof r.image === "string" ? r.image : typeof r.variantImage === "string" ? r.variantImage : null;
  if (!url) return null;
  const u = url.trim();
  return /^https?:\/\//i.test(u) || /^data:image\/(png|jpeg|webp|gif);base64,/i.test(u) ? u : null;
}

const unavailable = (a: AvailabilityStatus) => a === "OUT_OF_STOCK" || a === "DISCONTINUED";

/** Clé de comparaison d'une URL d'image (protocole, paramètres et casse ignorés). */
export function imageKey(url: string): string {
  return url.trim().replace(/^https?:\/\//i, "").replace(/^\/\//, "").split(/[?#]/)[0]!.toLowerCase();
}

/** Options exploitables d'une variante : objet de chaînes non vides, sinon null. */
export function cleanOptions(options: unknown): Record<string, string> | null {
  if (!options || typeof options !== "object" || Array.isArray(options)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(options as Record<string, unknown>)) {
    if (typeof v === "string" && v.trim() && k.trim()) out[k.trim()] = v.trim();
  }
  return Object.keys(out).length ? out : null;
}

function stockHint(availability: AvailabilityStatus, stock: number | null): string | null {
  if (unavailable(availability)) return null;
  if (stock != null && stock > 0 && stock <= 5) return stock === 1 ? "Plus qu'un exemplaire disponible" : `Plus que ${stock} exemplaires disponibles`;
  return null;
}

function maxQty(availability: AvailabilityStatus, stock: number | null) {
  if (unavailable(availability)) return 0;
  if (stock == null || availability === "ON_ORDER") return MAX_QTY;
  return Math.max(1, Math.min(MAX_QTY, stock));
}

export function buildProductOptions(p: ProductInput): ProductOptions {
  // Galerie : photos du produit, puis photos de variantes absentes de la liste (aucune photo n'est perdue).
  const images: GalleryImage[] = [];
  const index = new Map<string, number>();
  const addImage = (url: string | null | undefined, alt: string) => {
    if (!url || !url.trim()) return null;
    const k = imageKey(url);
    const found = index.get(k);
    if (found != null) return found;
    images.push({ url: url.trim(), alt });
    index.set(k, images.length - 1);
    return images.length - 1;
  };
  // Texte alternatif en français, dérivé du nom du produit (les textes importés de CJ sont souvent en anglais).
  for (const [i, img] of p.images.entries()) addImage(img.url, i === 0 ? p.name : `${p.name} — photo ${i + 1}`);

  const sellable = p.variants.filter((v) => v.availability !== "DISCONTINUED");
  const productDown = unavailable(p.availability);
  const rows = sellable.map((v) => {
    const availability: AvailabilityStatus = productDown ? p.availability : v.availability;
    return {
      v,
      availability,
      opts: cleanOptions(v.options),
      image: addImage(v.imageUrl, `${p.name} — ${v.name}`),
    };
  });

  // Axes par option si toutes les variantes ont les mêmes clés et des combinaisons distinctes ; sinon choix direct.
  // La base (jsonb) ne conserve pas l'ordre des clés : la couleur passe en premier, puis l'ordre alphabétique stable.
  const keys = rows[0]?.opts ? Object.keys(rows[0].opts).sort((a, b) => Number(frenchOptionName(b) === "Couleur") - Number(frenchOptionName(a) === "Couleur")) : [];
  const sameKeys = rows.length > 0 && keys.length > 0 && rows.every((r) => r.opts && Object.keys(r.opts).length === keys.length && keys.every((k) => r.opts![k] != null));
  const combos = new Set(rows.map((r) => (r.opts ? keys.map((k) => r.opts![k]).join("\u0000") : "")));
  const byOptions = sameKeys && combos.size === rows.length;

  const usedLabels = new Map<string, number>();
  const uniqueName = (name: string) => {
    const n = (usedLabels.get(name) ?? 0) + 1;
    usedLabels.set(name, n);
    return n === 1 ? name : `${name} (${n})`;
  };
  const opt = (o: Record<string, string>, key: string) => o[key] ?? "";
  const items = rows.map((r) => ({ ...r, o: byOptions && r.opts ? { ...r.opts } : { [SINGLE_AXIS]: uniqueName(r.v.name.trim() || "Option") } as Record<string, string> }));
  const axisKeys = byOptions ? keys : items.length ? [SINGLE_AXIS] : [];

  const axes: OptionAxis[] = axisKeys.map((key) => {
    const values: AxisValue[] = [];
    for (const { o } of items) {
      const value = opt(o, key);
      if (!values.some((x) => x.value === value)) values.push({ value, label: key === SINGLE_AXIS ? value : frenchOptionValue(value), image: null });
    }
    // Deux valeurs CJ traduites pareil (« Grey » / « Gery ») : on les distingue.
    const seen = new Map<string, number>();
    for (const val of values) seen.set(val.label, (seen.get(val.label) ?? 0) + 1);
    for (const val of values) if ((seen.get(val.label) ?? 0) > 1) val.label = `${val.label} (${val.value})`;
    return { key, label: key === SINGLE_AXIS ? "Option" : frenchOptionName(key), values, visual: false };
  });

  // Axe « visuel » : celui dont chaque valeur correspond à une seule photo (en priorité la couleur).
  const consistent = (axis: OptionAxis) => {
    let distinct = 0;
    for (const val of axis.values) {
      const imgs = new Set(items.filter((it) => opt(it.o, axis.key) === val.value).map((it) => it.image).filter((x) => x != null));
      if (imgs.size > 1) return false;
      if (imgs.size === 1) distinct++;
    }
    return distinct >= 2 || (axis.values.length === 1 && distinct === 1);
  };
  const isColor = (a: OptionAxis) => a.label === "Couleur";
  const visual = [...axes].sort((a, b) => Number(isColor(b)) - Number(isColor(a))).find(consistent);
  if (visual) {
    visual.visual = true;
    for (const val of visual.values) val.image = items.find((it) => opt(it.o, visual.key) === val.value && it.image != null)?.image ?? null;
  }
  const labelOf = (key: string, value: string) => axes.find((a) => a.key === key)?.values.find((x) => x.value === value)?.label ?? value;

  const variants: BuyVariant[] = items.map((it) => {
    const own = it.v.priceCents != null && it.v.priceCents !== p.price.unitCents;
    const vp = it.v.price ?? (own && it.v.priceCents != null ? { unitCents: it.v.priceCents, compareAtCents: null, discountPercent: null } : p.price);
    return {
      id: it.v.id,
      label: axisKeys.map((k) => labelOf(k, opt(it.o, k))).join(" / "),
      options: it.o,
      unitCents: vp.unitCents,
      compareAtCents: vp.compareAtCents,
      discountPercent: vp.discountPercent,
      availability: it.availability,
      available: !unavailable(it.availability),
      maxQty: maxQty(it.availability, it.v.stock),
      stockHint: stockHint(it.availability, it.v.stock),
      image: it.image ?? (visual ? visual.values.find((x) => x.value === opt(it.o, visual.key))?.image ?? null : null),
    };
  });

  return { images, axes, variants };
}

/** Variante achetable sans variantes : le produit lui-même. */
export function simpleOffer(p: ProductInput): Omit<BuyVariant, "id" | "label" | "options" | "image"> {
  return {
    unitCents: p.price.unitCents,
    compareAtCents: p.price.compareAtCents,
    discountPercent: p.price.discountPercent,
    availability: p.availability,
    available: !unavailable(p.availability),
    maxQty: maxQty(p.availability, p.stock),
    stockHint: stockHint(p.availability, p.stock),
  };
}

// ───────────────────────── Sélection (client) ─────────────────────────

export type Selection = Record<string, string>;

export function findVariant(variants: BuyVariant[], selection: Selection): BuyVariant | null {
  return variants.find((v) => Object.entries(v.options).every(([k, val]) => selection[k] === val)) ?? null;
}

/** Sélection initiale : variante demandée (lien partagé), sinon la première disponible, sinon la première. */
export function initialSelection(variants: BuyVariant[], preferredId?: string | null): Selection {
  const v = (preferredId ? variants.find((x) => x.id === preferredId) : null) ?? variants.find((x) => x.available) ?? variants[0];
  return v ? { ...v.options } : {};
}

export type ValueState = "available" | "switch" | "soldout";

/**
 * État d'une valeur d'option, évalué selon les choix des options précédentes (ordre des axes) :
 * la couleur (1er axe) n'est « épuisée » que si aucune taille n'est disponible dans cette couleur ;
 * la taille (2e axe) est évaluée pour la couleur choisie.
 * - available : au moins une variante achetable correspond ;
 * - switch : la valeur n'existe pas avec les choix précédents, mais existe ailleurs (les autres choix s'adaptent) ;
 * - soldout : aucune variante achetable avec cette valeur dans ce contexte.
 */
export function valueState(variants: BuyVariant[], axisOrder: string[], selection: Selection, axisKey: string, value: string): ValueState {
  const before = axisOrder.slice(0, Math.max(0, axisOrder.indexOf(axisKey)));
  const matching = variants.filter((v) => v.options[axisKey] === value && before.every((k) => v.options[k] === selection[k]));
  if (matching.length) return matching.some((v) => v.available) ? "available" : "soldout";
  return variants.some((v) => v.options[axisKey] === value && v.available) ? "switch" : "soldout";
}

/** Choix d'une valeur : garde les autres options si la combinaison existe, sinon prend la variante la plus proche (achetable en priorité). */
export function selectValue(variants: BuyVariant[], selection: Selection, axisKey: string, value: string): Selection {
  const next = { ...selection, [axisKey]: value };
  const exact = findVariant(variants, next);
  if (exact) return next;
  const score = (v: BuyVariant) => Object.entries(v.options).filter(([k, val]) => k !== axisKey && selection[k] === val).length + (v.available ? 100 : 0);
  const best = variants.filter((v) => v.options[axisKey] === value).sort((a, b) => score(b) - score(a))[0];
  return best ? { ...best.options } : selection;
}

/** Clic sur une photo : si elle appartient à une seule valeur de l'axe visuel, cette valeur est choisie. */
export function selectionForImage(axes: OptionAxis[], variants: BuyVariant[], selection: Selection, imageIndex: number): Selection | null {
  const axis = axes.find((a) => a.visual);
  if (!axis) return null;
  const values = axis.values.filter((v) => v.image === imageIndex);
  const only = values.length === 1 ? values[0] : undefined;
  if (!only || selection[axis.key] === only.value) return null;
  return selectValue(variants, selection, axis.key, only.value);
}
