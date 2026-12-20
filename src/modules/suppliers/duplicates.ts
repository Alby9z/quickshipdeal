import { db } from "@/lib/db";

/**
 * Détection des doublons entre fournisseurs : un même article ne doit pas apparaître deux fois dans le
 * catalogue parce qu'il existe chez CJ et chez AliExpress. Les identifiants ne se recoupent pas d'un
 * fournisseur à l'autre : on compare les noms (normalisés, mots significatifs). Heuristique prudente :
 * en cas de doute, l'import est refusé et l'administrateur peut relier le produit à la main.
 */
export type DuplicateEntry = { id: string; name: string; tokens?: Set<string> };
export type DuplicateIndex = DuplicateEntry[];

const STOP = new Set(["pour", "avec", "sans", "les", "des", "une", "and", "the", "for", "with", "pcs", "set", "lot", "new", "nouveau", "mini", "pack"]);

export function nameTokens(name: string): Set<string> {
  return new Set(
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w)),
  );
}

/** Indice de Jaccard entre deux ensembles de mots. */
export function similarity(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

export const DUPLICATE_THRESHOLD = 0.8;

export function findProbableDuplicate(name: string, index: DuplicateIndex, threshold = DUPLICATE_THRESHOLD): DuplicateEntry | null {
  const t = nameTokens(name);
  if (t.size < 2) return null;
  for (const e of index) {
    e.tokens ??= nameTokens(e.name);
    if (similarity(t, e.tokens) >= threshold) return e;
  }
  return null;
}

/** Produits non supprimés de la boutique (tous fournisseurs), pour comparer un lot d'imports. */
export async function loadDuplicateIndex(): Promise<DuplicateIndex> {
  return db.product.findMany({ where: { deletedAt: null }, select: { id: true, name: true } });
}
