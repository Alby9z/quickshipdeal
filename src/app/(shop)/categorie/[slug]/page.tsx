import { CATEGORY_COMPLEMENT, categoryTitle, fitDescription } from "@/lib/seo-text";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowDown, ChevronRight, SlidersHorizontal } from "lucide-react";
import { Chapter, Chips, dive, Mark } from "@/components/flight/chapter";
import { SKY, universeIcon, universeTone } from "@/components/flight/palette";
import { RayonHero } from "@/components/flight/rayon-card";
import { Voyage, type Aisle, type Stop } from "@/components/flight/voyage";
import { ProductCard } from "@/components/shop/product-card";
import { JsonLd, breadcrumbJsonLd } from "@/modules/seo/jsonld";
import { SubcategoryNav } from "@/components/shop/subcategory-nav";
import { childPhotos, filledCategoryWhere, getNavCategories, listProducts } from "@/modules/catalog/repository";

async function load(slug: string) {
  return db.category.findFirst({
    // Un rayon sans produit publié (ni dans ses sous-catégories) n'est pas affiché : 404 plutôt qu'une page vide.
    where: { slug, OR: [filledCategoryWhere(), { isVisible: true, children: { some: filledCategoryWhere() } }] },
    include: {
      seo: true,
      parent: { include: { children: { where: filledCategoryWhere(), orderBy: { position: "asc" }, select: { id: true, name: true, slug: true } } } },
      children: { where: filledCategoryWhere(), orderBy: { position: "asc" }, select: { id: true, name: true, slug: true, imageUrl: true, description: true } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return {};
  return {
    title: categoryTitle(c.seo?.title ?? c.name),
    description: c.seo?.description ?? fitDescription(c.description ?? `Produits de la catégorie ${c.name}.`, CATEGORY_COMPLEMENT),
    alternates: { canonical: `/categorie/${c.slug}` },
    robots: c.seo?.noIndex ? { index: false } : undefined,
  };
}

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const crumbs = [{ name: "Accueil", path: "/" }, { name: "Catégories", path: "/categories" }, ...(c.parent ? [{ name: c.parent.name, path: `/categorie/${c.parent.slug}` }] : []), { name: c.name, path: `/categorie/${c.slug}` }];
  const universe = c.parent?.slug ?? c.slug;
  const query = await searchParams;
  // Filtre, tri ou pagination : liste classique avec les filtres.
  if (Object.keys(query).length > 0)
    return (
      <>
        <JsonLd data={breadcrumbJsonLd(crumbs)} />
        <RayonHero universe={universe} name={c.name} description={c.description} photo={c.parent ? c.imageUrl : null} crumbs={crumbs} />
        <SubcategoryNav current={c.slug} parent={c.parent ? { name: c.parent.name, slug: c.parent.slug } : null} items={c.parent ? c.parent.children : c.children} />
        <CatalogView basePath={`/categorie/${c.slug}`} searchParams={query} defaults={{ category: c.slug }} hideCategoryFilter heading={`Produits ${c.name}`} />
      </>
    );

  const near = (c.parent ? c.parent.children.filter((s) => s.slug !== c.slug) : c.children).slice(0, 9);
  const [{ items, total }, nav, photos] = await Promise.all([
    listProducts({ category: c.slug, perPage: 48 }),
    getNavCategories(),
    childPhotos(near.map((s) => s.slug)),
  ]);
  const others = nav.filter((u) => u.slug !== universe);
  const tone = universeTone(universe);
  const filters = (
    <Link href={`/categorie/${c.slug}?vue=liste`} className="aisle-all">
      Filtrer et trier <SlidersHorizontal size={16} aria-hidden />
    </Link>
  );
  const stops: (Stop | Aisle)[] = [
    {
      label: c.name,
      tone,
      icon: universeIcon(universe),
      side: 1,
      content: (
        <Chapter universe={universe} side={1} name={c.name}>
          <nav aria-label="Fil d'Ariane" className="chapter-crumbs">
            {crumbs.slice(1, -1).map((x) => (
              <span key={x.path}>
                <Link href={x.path}>{x.name}</Link>
                <ChevronRight size={14} aria-hidden />
              </span>
            ))}
          </nav>
          <h1>{c.name}</h1>
          {c.description && <p>{c.description}</p>}
          <Chips universe={universe} label={c.parent ? `Autres sous-rayons : ${c.parent.name}` : `Sous-rayons : ${c.name}`} items={near.map((s) => ({ slug: s.slug, name: s.name, photo: photos.get(s.slug) }))} />
          <div className="chapter-actions">
            <a href={`/categorie/${c.slug}?vue=liste`} className="air-cta" data-fly="1">
              {total > 1 ? `Voir les ${total} produits` : "Voir le produit"} <ArrowDown size={20} aria-hidden />
            </a>
          </div>
        </Chapter>
      ),
    },
    { title: c.name, tone, cards: items.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />), link: filters },
    {
      label: "Changer de rayon",
      tone: SKY,
      content: (
        <div className="flight-content next">
          <h2>Et maintenant ?</h2>
          <p>
            {total > items.length ? (
              <Link href={`/categorie/${c.slug}?page=3`}>Voir la suite de ce rayon</Link>
            ) : (
              "Vous avez tout vu ici. Choisissez un autre rayon, on vous y emmène."
            )}
          </p>
          <nav aria-label="Autres rayons" className="next-list">
            {others.map((u) => (
              <Link key={u.slug} href={`/categorie/${u.slug}`} style={{ "--tone": universeTone(u.slug) } as CSSProperties} {...dive(u.slug, u.name)}>
                <Mark icon={universeIcon(u.slug)} />
                {u.name}
              </Link>
            ))}
          </nav>
        </div>
      ),
    },
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Voyage key={c.slug} stops={stops} />
    </>
  );
}
