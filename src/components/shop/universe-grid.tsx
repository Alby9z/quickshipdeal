import { RayonCard } from "@/components/flight/rayon-card";
import { Tilt } from "@/components/flight/tilt";
import { db } from "@/lib/db";
import { publicProductWhere } from "@/modules/catalog/repository";
import { DealIn } from "./deal-in";

/** Univers (catégories de 1er niveau) avec leurs sous-catégories et le nombre réel de produits publiés. */
export async function loadUniverses() {
  const count = {
    _count: { select: { primaryProducts: { where: publicProductWhere() } } },
  } as const;
  const cats = await db.category.findMany({
    where: { isVisible: true, parentId: null },
    orderBy: { position: "asc" },
    include: {
      ...count,
      children: {
        where: { isVisible: true },
        orderBy: { position: "asc" },
        include: count,
      },
    },
  });
  // Seuls les univers et sous-catégories qui contiennent des produits publiés sont affichés (aucun lien vers une page vide).
  return cats
    .map((c) => {
      const children = c.children.filter((s) => s._count.primaryProducts > 0);
      return {
        ...c,
        children,
        productCount:
          c._count.primaryProducts +
          children.reduce((n, s) => n + s._count.primaryProducts, 0),
      };
    })
    .filter((c) => c.productCount > 0);
}

export function UniverseGrid({ universes }: { universes: Awaited<ReturnType<typeof loadUniverses>> }) {
  return (
    <Tilt>
      <DealIn variant="flip" className="slabs">
        {universes.map((c) => (
          <RayonCard key={c.id} slug={c.slug} name={c.name} count={c.productCount} items={c.children} />
        ))}
      </DealIn>
    </Tilt>
  );
}
