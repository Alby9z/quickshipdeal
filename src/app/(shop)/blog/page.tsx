import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { redirect } from "next/navigation";
import { Newspaper } from "lucide-react";
import { listBlogCategories, listPosts } from "@/modules/blog/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { BlogCategoryNav, Pagination, PostCard, ShopCta } from "@/components/blog/post-card";
import { clampInt } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({
  title: "Blog : guides d'achat et conseils pratiques",
  description: "Guides d'achat, conseils d'utilisation et idées pratiques autour des produits QuickShipDeals : animaux, maison, sport, voyage, accessoires du quotidien.",
  path: "/blog",
});
export const revalidate = 300;

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string; categorie?: string; tag?: string }> }) {
  const sp = await searchParams;
  // Ancienne URL à paramètre → URL propre de catégorie.
  if (sp.categorie) redirect(`/blog/categorie/${encodeURIComponent(sp.categorie)}`);
  const page = clampInt(sp.page, 1, 100, 1);
  const [{ items, pages }, cats] = await Promise.all([listPosts(page, undefined, sp.tag), listBlogCategories()]);
  const [first, ...rest] = items;
  const showFeatured = page === 1 && !sp.tag && first;
  return (
    <>
      <PageHeader eyebrow="Blog QuickShipDeals" title={sp.tag ? `Articles : #${sp.tag}` : "Conseils, guides d'achat et idées pratiques"} description="Des articles concrets pour bien choisir, bien utiliser et bien entretenir vos produits du quotidien." />
      <div className="container-page mt-8 space-y-8">
        <BlogCategoryNav categories={cats} />
        {items.length === 0 ? (
          <EmptyState icon={<Newspaper className="size-7" aria-hidden />} title="Aucun article publié pour le moment" />
        ) : (
          <>
            {showFeatured && <PostCard post={first} featured />}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {(showFeatured ? rest : items).map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          </>
        )}
        <Pagination page={page} pages={pages} base="/blog" />
        <ShopCta />
      </div>
    </>
  );
}
