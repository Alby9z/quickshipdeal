import { CATEGORY_COMPLEMENT, categoryTitle, fitDescription } from "@/lib/seo-text";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { JsonLd, breadcrumbJsonLd } from "@/modules/seo/jsonld";
import { SubcategoryNav } from "@/components/shop/subcategory-nav";
import { filledCategoryWhere } from "@/modules/catalog/repository";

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
    ...pageMetadata({
      title: categoryTitle(c.seo?.title ?? c.name),
      description: fitDescription(c.seo?.description ?? c.description ?? `Produits de la catégorie ${c.name}.`, CATEGORY_COMPLEMENT),
      path: `/categorie/${c.slug}`,
      image: c.imageUrl ? { url: c.imageUrl, alt: c.name } : undefined,
    }),
    robots: c.seo?.noIndex ? { index: false } : undefined,
  };
}

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const crumbs = [{ name: "Accueil", path: "/" }, { name: "Catégories", path: "/categories" }, ...(c.parent ? [{ name: c.parent.name, path: `/categorie/${c.parent.slug}` }] : []), { name: c.name, path: `/categorie/${c.slug}` }];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <header className="relative overflow-hidden bg-night-900 text-white">
        <div className="bg-grid absolute inset-0" aria-hidden />
        <div className="container-page relative grid items-center gap-6 py-10 sm:grid-cols-[1fr_auto] sm:py-14">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">{c.parent?.name ?? "Univers"}</p>
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{c.name}</h1>
            {c.description && <p className="mt-3 max-w-2xl text-white/75">{c.description}</p>}
          </div>
          {c.imageUrl && (
            <div className="relative hidden aspect-square w-40 overflow-hidden rounded-2xl border border-white/15 bg-white sm:block lg:w-52">
              <Image src={c.imageUrl} unoptimized={!isAllowedImageUrl(c.imageUrl)} alt="" fill priority sizes="208px" className="object-cover" />
            </div>
          )}
        </div>
        <div className="route-line h-1" aria-hidden />
      </header>
      {!c.parent && c.children.length > 0 ? (
        <nav aria-label={`Sous-catégories de ${c.name}`} className="container-page mt-8">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {c.children.map((s) => (
              <li key={s.id}>
                <Link href={`/categorie/${s.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:border-night-900/30 hover:shadow-card">
                  <span className="relative block aspect-square w-full overflow-hidden bg-surface">
                    {s.imageUrl ? <Image src={s.imageUrl} unoptimized={!isAllowedImageUrl(s.imageUrl)} alt="" fill sizes="(min-width:1280px) 200px, (min-width:640px) 30vw, 45vw" className="object-cover transition duration-300 group-hover:scale-105" /> : <ShoppingBag className="absolute inset-0 m-auto size-8 text-muted" aria-hidden />}
                  </span>
                  <span className="px-3 py-2.5 text-sm font-semibold leading-tight text-night-900">{s.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <SubcategoryNav current={c.slug} parent={c.parent ? { name: c.parent.name, slug: c.parent.slug } : null} items={c.parent ? c.parent.children : c.children} />
      )}
      <CatalogView basePath={`/categorie/${c.slug}`} searchParams={await searchParams} defaults={{ category: c.slug }} hideCategoryFilter heading={`Produits ${c.name}`} />
    </>
  );
}
