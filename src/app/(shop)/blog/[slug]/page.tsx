import { BLOG_COMPLEMENT, fitDescription, fitTitle, markdownToText } from "@/lib/seo-text";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { productSlugsInContent, publicPostWhere, readingMinutes, relatedPosts, shopCategoryInContent } from "@/modules/blog/queries";
import { productCardsBySlugs } from "@/modules/catalog/repository";
import { Markdown } from "@/components/shop/markdown";
import { ProductCard } from "@/components/shop/product-card";
import { PostCard, ShopCta } from "@/components/blog/post-card";
import { JsonLd, breadcrumbJsonLd } from "@/modules/seo/jsonld";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;
const load = (slug: string) => db.blogPost.findFirst({ where: { slug, ...publicPostWhere() }, include: { seo: true, category: true, author: { select: { name: true } } } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return {};
  const meta = pageMetadata({
    title: fitTitle(p.seo?.title ?? p.title),
    description: fitDescription(p.seo?.description ?? p.excerpt ?? markdownToText(p.content), BLOG_COMPLEMENT),
    path: `/blog/${p.slug}`,
    image: p.coverUrl ? { url: p.coverUrl, alt: p.coverAlt ?? p.title } : undefined,
  });
  return {
    ...meta,
    robots: p.seo?.noIndex ? { index: false } : undefined,
    openGraph: { ...meta.openGraph, type: "article", publishedTime: (p.publishAt ?? p.createdAt).toISOString(), modifiedTime: p.updatedAt.toISOString() },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const [products, related, category] = await Promise.all([
    productCardsBySlugs(productSlugsInContent(p.content).slice(0, 8)),
    relatedPosts(p.id, p.categoryId),
    (async () => {
      const slug = shopCategoryInContent(p.content);
      return slug ? db.category.findFirst({ where: { slug, isVisible: true }, select: { name: true, slug: true } }) : null;
    })(),
  ]);
  const base = siteUrl();
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: p.title,
            description: p.excerpt ?? undefined,
            datePublished: (p.publishAt ?? p.createdAt).toISOString(),
            dateModified: p.updatedAt.toISOString(),
            author: { "@type": "Organization", name: "QuickShipDeals", url: base },
            publisher: { "@type": "Organization", name: "QuickShipDeals", logo: { "@type": "ImageObject", url: `${base}/logo.png` } },
            image: p.coverUrl ?? undefined,
            mainEntityOfPage: `${base}/blog/${p.slug}`,
            articleSection: p.category?.name,
            keywords: p.tags.join(", ") || undefined,
          },
          breadcrumbJsonLd([{ name: "Blog", path: "/blog" }, ...(p.category ? [{ name: p.category.name, path: `/blog/categorie/${p.category.slug}` }] : []), { name: p.title, path: `/blog/${p.slug}` }]),
        ]}
      />
      <article className="container-page mt-8 max-w-3xl">
        <nav className="text-sm text-muted" aria-label="Fil d'Ariane">
          <Link href="/blog" className="hover:text-electric-600">Blog</Link>
          {p.category && <> / <Link href={`/blog/categorie/${p.category.slug}`} className="hover:text-electric-600">{p.category.name}</Link></>}
        </nav>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">{p.title}</h1>
        <p className="mt-3 text-sm text-muted">{formatDate(p.publishAt ?? p.createdAt)} · {readingMinutes(p.content)} min de lecture{p.updatedAt.getTime() - (p.publishAt ?? p.createdAt).getTime() > 86_400_000 ? ` · mis à jour le ${formatDate(p.updatedAt)}` : ""}</p>
        {p.excerpt && <p className="mt-5 text-lg text-ink/80">{p.excerpt}</p>}
        {p.coverUrl && <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-2xl bg-surface"><Image src={p.coverUrl} unoptimized={!isAllowedImageUrl(p.coverUrl)} alt={p.coverAlt ?? ""} fill priority sizes="(min-width:768px) 768px, 100vw" className="object-cover" /></div>}
        <div className="mt-8"><Markdown>{p.content}</Markdown></div>
        {p.tags.length > 0 && <p className="mt-8 flex flex-wrap gap-2">{p.tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full bg-surface px-3 py-1 text-xs">#{t}</Link>)}</p>}
      </article>
      {products.length > 0 && (
        <section className="container-page mt-12" aria-labelledby="produits-article">
          <h2 id="produits-article" className="text-2xl font-extrabold">Les produits cités dans cet article</h2>
          <p className="mt-1 text-sm text-muted">Prix et disponibilités à jour.</p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{products.map((pr) => <ProductCard key={pr.id} product={pr} />)}</div>
        </section>
      )}
      <div className="container-page mt-12 max-w-5xl">
        <ShopCta href={category ? `/categorie/${category.slug}` : "/boutique"} title={category ? `Découvrir le rayon ${category.name}` : undefined} />
      </div>
      {related.length > 0 && (
        <section className="container-page mt-12" aria-labelledby="a-lire">
          <h2 id="a-lire" className="text-2xl font-extrabold">À lire aussi</h2>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{related.map((r) => <PostCard key={r.id} post={r} />)}</div>
        </section>
      )}
    </>
  );
}
