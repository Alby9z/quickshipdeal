import { describe, expect, it } from "vitest";
import {
  buildProductOptions,
  cleanOptions,
  findVariant,
  imageKey,
  initialSelection,
  selectValue,
  selectionForImage,
  simpleOffer,
  SINGLE_AXIS,
  valueState,
  variantImageFromRaw,
  type ProductInput,
  type VariantInput,
} from "./product-options";
import { customerReference, isSupplierReference } from "./public-reference";

const price = { unitCents: 2490, compareAtCents: null, discountPercent: null };
const v = (id: string, options: unknown, extra: Partial<VariantInput> = {}): VariantInput => ({ id, name: id, options, priceCents: null, availability: "IN_STOCK", stock: null, imageUrl: null, ...extra });
const product = (variants: VariantInput[], extra: Partial<ProductInput> = {}): ProductInput => ({
  name: "Parapluie",
  availability: "IN_STOCK",
  price,
  stock: null,
  images: [{ url: "https://cf.cjdropshipping.com/main.jpg", alt: "Parapluie" }],
  variants,
  ...extra,
});

describe("buildProductOptions — couleurs avec photos (parapluie CJ)", () => {
  const p = product([
    v("beige", { Color: "Beige" }, { imageUrl: "https://cf.cjdropshipping.com/beige.jpg" }),
    v("rose", { Color: "Pink" }, { imageUrl: "https://cf.cjdropshipping.com/pink.jpg" }),
    v("violet", { Color: "Purple" }, { imageUrl: "https://cf.cjdropshipping.com/purple.jpg?x=1", priceCents: 2690 }),
    v("bleu", { Color: "Blue" }, { imageUrl: "https://cf.cjdropshipping.com/blue.jpg", availability: "OUT_OF_STOCK" }),
  ]);
  const o = buildProductOptions(p);

  it("ajoute les photos des variantes à la galerie sans doublon", () => {
    expect(o.images.map((i) => i.url)).toEqual([
      "https://cf.cjdropshipping.com/main.jpg",
      "https://cf.cjdropshipping.com/beige.jpg",
      "https://cf.cjdropshipping.com/pink.jpg",
      "https://cf.cjdropshipping.com/purple.jpg?x=1",
      "https://cf.cjdropshipping.com/blue.jpg",
    ]);
  });
  it("traduit l'axe et les valeurs, et associe chaque couleur à sa photo", () => {
    expect(o.axes).toHaveLength(1);
    expect(o.axes[0]).toMatchObject({ key: "Color", label: "Couleur", visual: true });
    expect(o.axes[0]!.values.map((x) => [x.label, x.image])).toEqual([["Beige", 1], ["Rose", 2], ["Violet", 3], ["Bleu", 4]]);
  });
  it("prix, stock et photo propres à chaque variante", () => {
    const violet = o.variants.find((x) => x.id === "violet")!;
    expect(violet).toMatchObject({ unitCents: 2690, image: 3, available: true, label: "Violet" });
    const bleu = o.variants.find((x) => x.id === "bleu")!;
    expect(bleu).toMatchObject({ available: false, maxQty: 0, availability: "OUT_OF_STOCK" });
  });
  it("sélection : violet affiche la variante violette, bleu est épuisé", () => {
    const sel = selectValue(o.variants, initialSelection(o.variants), "Color", "Purple");
    expect(findVariant(o.variants, sel)?.id).toBe("violet");
    expect(valueState(o.variants, ["Color"], sel, "Color", "Blue")).toBe("soldout");
    expect(valueState(o.variants, ["Color"], sel, "Color", "Pink")).toBe("available");
  });
  it("clic sur la photo rose : la couleur rose est choisie", () => {
    const sel = initialSelection(o.variants);
    expect(findVariant(o.variants, selectionForImage(o.axes, o.variants, sel, 2)!)?.id).toBe("rose");
    expect(selectionForImage(o.axes, o.variants, sel, 0)).toBeNull(); // photo générale : pas de changement
  });
});

describe("buildProductOptions — couleur × taille partiellement disponible", () => {
  const p = product([
    v("rouge-s", { Color: "Red", Size: "S" }, { imageUrl: "https://x.test/red.jpg" }),
    v("rouge-m", { Color: "Red", Size: "M" }, { imageUrl: "https://x.test/red.jpg", availability: "OUT_OF_STOCK" }),
    v("noir-m", { Color: "Black", Size: "M" }, { imageUrl: "https://x.test/black.jpg", stock: 3, availability: "LOW_STOCK" }),
    v("noir-l", { Color: "Black", Size: "L" }, { imageUrl: "https://x.test/black.jpg" }),
  ]);
  const o = buildProductOptions(p);

  it("couleur en premier même si la base renvoie les clés dans un autre ordre (jsonb)", () => {
    const o2 = buildProductOptions(product([v("a", { Size: "S", Color: "Red" }), v("b", { Size: "M", Color: "Black" })]));
    expect(o2.axes.map((a) => a.label)).toEqual(["Couleur", "Taille"]);
  });
  it("deux axes, couleur visuelle", () => {
    expect(o.axes.map((a) => a.label)).toEqual(["Couleur", "Taille"]);
    expect(o.axes.find((a) => a.label === "Couleur")!.visual).toBe(true);
    expect(o.variants.find((x) => x.id === "noir-m")!.label).toBe("Noir / M");
  });
  const order = ["Color", "Size"];
  it("combinaison inexistante : les autres choix s'adaptent", () => {
    const sel = { Color: "Red", Size: "S" };
    expect(valueState(o.variants, order, sel, "Size", "L")).toBe("switch");
    expect(findVariant(o.variants, selectValue(o.variants, sel, "Size", "L"))?.id).toBe("noir-l");
  });
  it("combinaison épuisée : indiquée, sélectionnable mais non achetable", () => {
    const sel = { Color: "Red", Size: "S" };
    expect(valueState(o.variants, order, sel, "Size", "M")).toBe("soldout");
    // La couleur Rouge reste proposée (Rouge / S disponible) même si Rouge / M est épuisé.
    expect(valueState(o.variants, order, { Color: "Red", Size: "M" }, "Color", "Red")).toBe("available");
    const next = selectValue(o.variants, sel, "Size", "M");
    expect(findVariant(o.variants, next)).toMatchObject({ id: "rouge-m", available: false });
  });
  it("stock faible : quantité limitée et message", () => {
    const noirM = o.variants.find((x) => x.id === "noir-m")!;
    expect(noirM.maxQty).toBe(3);
    expect(noirM.stockHint).toBe("Plus que 3 exemplaires disponibles");
  });
  it("variante demandée par lien", () => {
    expect(initialSelection(o.variants, "noir-l")).toEqual({ Color: "Black", Size: "L" });
    expect(initialSelection(o.variants, "inconnue")).toEqual({ Color: "Red", Size: "S" });
  });
});

describe("buildProductOptions — structures CJ hétérogènes", () => {
  it("clés différentes d'une variante à l'autre : chaque variante devient un choix direct", () => {
    const o = buildProductOptions(product([v("Modèle A", { Color: "Red" }), v("Modèle B", { Style: "B" }), v("Modèle C", {})]));
    expect(o.axes).toHaveLength(1);
    expect(o.axes[0]!.key).toBe(SINGLE_AXIS);
    expect(o.axes[0]!.values.map((x) => x.label)).toEqual(["Modèle A", "Modèle B", "Modèle C"]);
    expect(o.variants.map((x) => findVariant(o.variants, x.options)?.id)).toEqual(["Modèle A", "Modèle B", "Modèle C"]);
  });
  it("combinaisons en double : choix direct, noms rendus uniques", () => {
    const o = buildProductOptions(product([v("Lot", { Color: "Red" }), v("Lot", { Color: "Red" }, { id: "b" })]));
    expect(o.axes[0]!.values.map((x) => x.label)).toEqual(["Lot", "Lot (2)"]);
  });
  it("valeurs traduites identiques : distinguées", () => {
    const o = buildProductOptions(product([v("a", { Color: "Grey" }), v("b", { Color: "Gery" })]));
    expect(o.axes[0]!.values.map((x) => x.label)).toEqual(["Gris (Grey)", "Gris (Gery)"]);
  });
  it("variantes arrêtées masquées, axes calculés sur les variantes vendables", () => {
    const o = buildProductOptions(product([v("bleu", { Couleur: "Bleu" }), v("rose", { Couleur: "Rose" }), v("us", { Prise: "US" }, { availability: "DISCONTINUED" })]));
    expect(o.variants.map((x) => x.id)).toEqual(["bleu", "rose"]);
    expect(o.axes[0]!.label).toBe("Couleur");
  });
  it("sans photo de variante : aucun axe visuel, galerie inchangée", () => {
    const o = buildProductOptions(product([v("s", { Size: "S" }), v("m", { Size: "M" })]));
    expect(o.axes[0]!.visual).toBe(false);
    expect(o.images).toHaveLength(1);
    expect(o.variants.every((x) => x.image === null)).toBe(true);
  });
  it("photo identique pour plusieurs couleurs : pas d'association trompeuse", () => {
    const o = buildProductOptions(product([v("a", { Color: "Red", Size: "S" }, { imageUrl: "https://x.test/1.jpg" }), v("b", { Color: "Red", Size: "M" }, { imageUrl: "https://x.test/2.jpg" })]));
    // Rouge a deux photos différentes selon la taille : l'axe couleur n'est pas « visuel », mais chaque variante garde sa photo.
    expect(o.axes.find((a) => a.label === "Couleur")!.visual).toBe(false);
    expect(o.variants.map((x) => x.image)).toEqual([1, 2]);
  });
  it("produit en rupture : toutes les variantes sont indisponibles", () => {
    const o = buildProductOptions(product([v("a", { Color: "Red" })], { availability: "OUT_OF_STOCK" }));
    expect(o.variants[0]).toMatchObject({ available: false, availability: "OUT_OF_STOCK" });
  });
  it("produit sans variante : offre du produit", () => {
    const p = product([], { price: { unitCents: 1990, compareAtCents: 2490, discountPercent: 20 }, stock: 1, availability: "LOW_STOCK" });
    const o = buildProductOptions(p);
    expect(o.axes).toEqual([]);
    expect(o.variants).toEqual([]);
    expect(simpleOffer(p)).toMatchObject({ unitCents: 1990, compareAtCents: 2490, available: true, maxQty: 1, stockHint: "Plus qu'un exemplaire disponible" });
  });
  it("prix promotionnel conservé seulement pour les variantes au prix du produit", () => {
    const p = product([v("a", { Size: "S" }), v("b", { Size: "XL" }, { priceCents: 2990 })], { price: { unitCents: 1990, compareAtCents: 2490, discountPercent: 20 } });
    const o = buildProductOptions(p);
    expect(o.variants[0]).toMatchObject({ unitCents: 1990, compareAtCents: 2490 });
    expect(o.variants[1]).toMatchObject({ unitCents: 2990, compareAtCents: null });
  });
});

describe("utilitaires", () => {
  it("cleanOptions ignore les valeurs vides et non textuelles", () => {
    expect(cleanOptions({ Color: " Red ", Size: "", n: 3 })).toEqual({ Color: "Red" });
    expect(cleanOptions([])).toBeNull();
    expect(cleanOptions(null)).toBeNull();
  });
  it("imageKey ignore protocole, paramètres et casse", () => {
    expect(imageKey("https://A.test/x.JPG?w=1")).toBe(imageKey("http://a.test/x.jpg"));
  });
  it("variantImageFromRaw lit la photo de variante CJ", () => {
    expect(variantImageFromRaw({ image: "https://cf.cjdropshipping.com/v.jpg" })).toBe("https://cf.cjdropshipping.com/v.jpg");
    expect(variantImageFromRaw({ variantImage: "https://cf.cjdropshipping.com/w.jpg" })).toBe("https://cf.cjdropshipping.com/w.jpg");
    expect(variantImageFromRaw({ image: "javascript:alert(1)" })).toBeNull();
    expect(variantImageFromRaw(null)).toBeNull();
  });
});

describe("références affichées au client", () => {
  it("masque les références fournisseur CJ", () => {
    expect(isSupplierReference("CJ-CJJT1034546")).toBe(true);
    expect(customerReference("CJ-CJJT1034546")).toBeNull();
    expect(customerReference("cj_abc")).toBeNull();
  });
  it("conserve les références propres à la boutique", () => {
    expect(customerReference("QSD-LAMPE-01")).toBe("QSD-LAMPE-01");
    expect(customerReference("T-KAL-1")).toBe("T-KAL-1");
    expect(customerReference("")).toBeNull();
  });
});

describe("textes alternatifs en français", () => {
  it("dérivés du nom du produit, jamais du texte importé", () => {
    const o = buildProductOptions({ name: "Laisse rétractable", availability: "IN_STOCK", price: undefined as never, stock: 3, images: [{ url: "https://cf.cjdropshipping.com/1.jpg", alt: "Automatic retractable dog leash" }, { url: "https://cf.cjdropshipping.com/2.jpg", alt: "Automatic retractable dog leash" }], variants: [] });
    expect(o.images.map((i) => i.alt)).toEqual(["Laisse rétractable", "Laisse rétractable — photo 2"]);
  });
});
