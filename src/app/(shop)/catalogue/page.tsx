import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { ArrowRight, Layers, Sparkles, Tag, TrendingUp } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { loadUniverses } from "@/components/shop/universe-grid";

export const metadata: Metadata = pageMetadata({
  title: "Catalogue complet : tous nos univers",
  description: "Le catalogue complet QuickShipDeals : tous les univers et toutes les catégories, avec le nombre de produits disponibles.",
  path: "/catalogue",
});
export const revalidate = 300;

const SHORTCUTS = [
  { href: "/boutique", label: "Tous les produits", icon: Layers },
  { href: "/nouveautes", label: "Nouveautés", icon: Sparkles },
  { href: "/meilleures-ventes", label: "Meilleures ventes", icon: TrendingUp },
  { href: "/promotions", label: "Promotions", icon: Tag },
];

const plural = (n: number) => `${n.toLocaleString("fr-FR")} produit${n > 1 ? "s" : ""}`;

/** Plan du catalogue : chaque univers et ses sous-catégories, avec le nombre réel de produits publiés (aucun lien vers une page vide). */
export default async function Page() {
  const universes = await loadUniverses();
  const total = universes.reduce((n, u) => n + u.productCount, 0);
  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Le catalogue complet"
        description={total > 0 ? `${plural(total)} répartis en ${universes.length} univers. Les prix et les stocks sont mis à jour automatiquement.` : undefined}
      />
      <div className="container-page mt-10">
        <nav aria-label="Raccourcis" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {SHORTCUTS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 font-semibold shadow-card transition hover:border-orange-500">
              <Icon className="size-5 shrink-0 text-orange-500" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>

        {universes.length === 0 ? (
          <EmptyState icon={<Layers className="size-7" aria-hidden />} title="Le catalogue arrive bientôt" />
        ) : (
          <div className="mt-12 space-y-10">
            {universes.map((u) => (
              <section key={u.id} aria-labelledby={`u-${u.slug}`} className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 id={`u-${u.slug}`} className="text-xl font-extrabold">
                    <Link href={`/categorie/${u.slug}`} className="hover:text-orange-600">{u.name}</Link>
                  </h2>
                  <Link href={`/categorie/${u.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-electric-500 hover:underline">
                    Voir les {plural(u.productCount)} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
                {u.children.length > 0 && (
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {u.children.map((c) => (
                      <li key={c.id}>
                        <Link href={`/categorie/${c.slug}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm hover:bg-surface">
                          <span className="font-medium">{c.name}</span>
                          <span className="shrink-0 text-muted">{c._count.primaryProducts.toLocaleString("fr-FR")}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
