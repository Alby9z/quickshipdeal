import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { UniverseSymbol } from "@/components/flight/symbol";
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

export function UniverseGrid({
  universes,
}: {
  universes: Awaited<ReturnType<typeof loadUniverses>>;
}) {
  return (
    <DealIn variant="flip" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {universes.map((c) => (
        <div
          key={c.id}
          className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card"
        >
          <Link
            href={`/categorie/${c.slug}`}
            className="group relative block aspect-[16/9] overflow-hidden bg-surface"
            tabIndex={-1}
            aria-hidden
          >
            {c.imageUrl ? (
              <Image
                src={c.imageUrl}
                unoptimized={!isAllowedImageUrl(c.imageUrl)}
                alt=""
                fill
                sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center"><UniverseSymbol slug={c.slug}/></span>
            )}
          </Link>
          <div className="flex-1 p-6">
            <Link
              href={`/categorie/${c.slug}`}
              className="text-lg font-bold text-night-900 hover:text-electric-500"
            >
              {c.name}
            </Link>
            <p className="text-xs text-muted">
              {c.productCount} produit{c.productCount > 1 ? "s" : ""}
            </p>
            {c.description && (
              <p className="mt-2 text-sm text-muted">{c.description}</p>
            )}
            {c.children.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {c.children.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/categorie/${s.slug}`}
                      className="rounded-full bg-surface px-3 py-1 text-xs font-medium hover:bg-electric-100"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ))}
    </DealIn>
  );
}
