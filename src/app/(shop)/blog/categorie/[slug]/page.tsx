import { BLOG_COMPLEMENT, fitDescription, fitTitle } from "@/lib/seo-text";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { listBlogCategories, listPosts } from "@/modules/blog/queries";
import { PageHeader } from "@/components/ui/misc";
import { BlogCategoryNav, Pagination, PostCard, ShopCta } from "@/components/blog/post-card";
import { JsonLd, breadcrumbJsonLd } from "@/modules/seo/jsonld";
import { clampInt } from "@/lib/utils";

export const revalidate = 300;
const load = (slug: string) => db.blogCategory.findUnique({ where: { slug } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return {};
  return pageMetadata({
    title: fitTitle(`${c.name} : articles et conseils`),
    description: fitDescription(c.description ?? `Tous nos articles ${c.name.toLowerCase()} : guides d'achat, conseils et idées pratiques.`, BLOG_COMPLEMENT),
    path: `/blog/categorie/${c.slug}`,
  });
}

export default async function BlogCategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) notFound();
  const page = clampInt((await searchParams).page, 1, 100, 1);
  const [{ items, pages }, cats] = await Promise.all([listPosts(page, slug), listBlogCategories()]);
  if (items.length === 0 && page === 1) notFound();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Blog", path: "/blog" }, { name: c.name, path: `/blog/categorie/${c.slug}` }])} />
      <PageHeader eyebrow="Blog" title={c.name} description={c.description ?? undefined}>
        <Link href="/blog" className="mt-4 inline-block text-sm text-white/70 hover:text-white">← Tous les articles</Link>
      </PageHeader>
      <div className="container-page mt-8 space-y-8">
        <BlogCategoryNav categories={cats} active={slug} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <PostCard key={p.id} post={p} />)}</div>
        <Pagination page={page} pages={pages} base={`/blog/categorie/${slug}`} />
        <ShopCta />
      </div>
    </>
  );
}
