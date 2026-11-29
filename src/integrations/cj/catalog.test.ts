import { describe, expect, it } from "vitest";
import { flattenCjCategories, parseUsdCents } from "./catalog";

describe("flattenCjCategories", () => {
  it("aplatit l'arbre CJ à 3 niveaux avec des chemins et des parents", () => {
    const flat = flattenCjCategories([
      {
        categoryFirstName: "Pet Supplies",
        categoryFirstList: [
          { categorySecondName: "Dog Supplies", categorySecondList: [{ categoryId: "A1", categoryName: "Dog Toys" }, { categoryId: "A2", categoryName: "Dog Beds" }] },
        ],
      },
    ]);
    expect(flat).toHaveLength(4);
    expect(flat[0]).toMatchObject({ level: 1, externalId: "l1:Pet Supplies", parentExternalId: null });
    expect(flat[1]).toMatchObject({ level: 2, externalId: "l2:Pet Supplies/Dog Supplies", parentExternalId: "l1:Pet Supplies" });
    expect(flat[2]).toMatchObject({ level: 3, externalId: "A1", parentExternalId: "l2:Pet Supplies/Dog Supplies", path: "Pet Supplies › Dog Supplies › Dog Toys" });
  });

  it("utilise les identifiants CJ des niveaux 1 et 2 quand ils sont fournis", () => {
    const flat = flattenCjCategories([{ categoryFirstId: "F1", categoryFirstName: "Home", categoryFirstList: [{ categorySecondId: "S1", categorySecondName: "Kitchen", categorySecondList: [] }] }]);
    expect(flat.map((c) => c.externalId)).toEqual(["F1", "S1"]);
  });
});

describe("parseUsdCents", () => {
  it("lit un prix simple, une fourchette ou un nombre", () => {
    expect(parseUsdCents("12.5")).toBe(1250);
    expect(parseUsdCents("1.20 -- 3.40")).toBe(120);
    expect(parseUsdCents(7.99)).toBe(799);
  });
  it("renvoie null quand le prix est absent ou illisible", () => {
    expect(parseUsdCents(undefined)).toBeNull();
    expect(parseUsdCents("")).toBeNull();
    expect(parseUsdCents("N/A")).toBeNull();
  });
});
