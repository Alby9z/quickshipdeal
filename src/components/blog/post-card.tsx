import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { formatDate } from "@/lib/utils";

type Post = { slug: string; title: string; excerpt: string | null; coverUrl: string | null; coverAlt: string | null; publishAt: Date | null; createdAt: Date; category: { name: string; slug: string } | null };

export function PostCard({ post, featured = false }: { post: Post; featured?: boolean }) {
  return (
    <article className={`group overflow-hidden rounded-2xl border border-line bg-white shadow-card ${featured ? "lg:grid lg:grid-cols-2" : ""}`}>
      <Link href={`/blog/${post.slug}`} className={`relative block bg-surface ${featured ? "aspect-[16/10] lg:aspect-auto lg:min-h-80" : "aspect-[16/10]"}`} tabIndex={-1} aria-hidden>
        {post.coverUrl ? (
          <Image src={post.coverUrl} unoptimized={!isAllowedImageUrl(post.coverUrl)} alt="" fill sizes={featured ? "(min-width:1024px) 50vw, 100vw" : "(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"} className="object-cover transition duration-300 group-hover:scale-[1.03]" priority={featured} />
        ) : (
          <span className="flex h-full items-center justify-center text-muted"><Newspaper className="size-10" /></span>
        )}
      </Link>
      <div className={featured ? "flex flex-col justify-center p-6 sm:p-8" : "p-5"}>
        <p className="text-xs font-medium text-muted">
          {post.category && <Link href={`/blog/categorie/${post.category.slug}`} className="text-orange-600 hover:underline">{post.category.name}</Link>}
          {post.category ? " · " : ""}
          {formatDate(post.publishAt ?? post.createdAt)}
        </p>
        <h2 className={`mt-2 font-bold leading-snug ${featured ? "text-2xl sm:text-3xl" : "text-lg"}`}>
          <Link href={`/blog/${post.slug}`} className="hover:text-electric-600">{post.title}</Link>
        </h2>
        {post.excerpt && <p className={`mt-2 text-sm text-muted ${featured ? "" : "line-clamp-3"}`}>{post.excerpt}</p>}
        {featured && <Link href={`/blog/${post.slug}`} className="mt-5 inline-flex w-fit rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600">Lire l&apos;article</Link>}
      </div>
    </article>
  );
}

export function BlogCategoryNav({ categories, active }: { categories: { slug: string; name: string; _count: { posts: number } }[]; active?: string }) {
  if (categories.length === 0) return null;
  const chip = (on: boolean) => `whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${on ? "bg-night-900 text-white" : "bg-surface hover:bg-electric-100"}`;
  return (
    <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Catégories du blog">
      <Link href="/blog" className={chip(!active)} aria-current={!active ? "page" : undefined}>Tous les articles</Link>
      {categories.map((c) => (
        <Link key={c.slug} href={`/blog/categorie/${c.slug}`} className={chip(active === c.slug)} aria-current={active === c.slug ? "page" : undefined}>
          {c.name} <span className="opacity-60">({c._count.posts})</span>
        </Link>
      ))}
    </nav>
  );
}

export function ShopCta({ href = "/boutique", title = "Envie de passer à la pratique ?", text = "Retrouvez une sélection de produits livrés en France, avec suivi de colis et retours sous 14 jours." }: { href?: string; title?: string; text?: string }) {
  return (
    <aside className="relative overflow-hidden rounded-2xl bg-night-900 p-6 text-white sm:p-8">
      <div className="absolute -right-16 -top-16 size-56 rounded-full bg-electric-500/30 blur-3xl" aria-hidden />
      <p className="relative text-xl font-extrabold">{title}</p>
      <p className="relative mt-2 max-w-xl text-sm text-white/75">{text}</p>
      <Link href={href} className="relative mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600">Voir les produits</Link>
    </aside>
  );
}

export function Pagination({ page, pages, base }: { page: number; pages: number; base: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => (p === 1 ? base : `${base}?page=${p}`);
  return (
    <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
      {page > 1 && <Link href={href(page - 1)} rel="prev" className="rounded-xl border border-line px-4 py-2 text-sm">Précédent</Link>}
      <span className="text-sm text-muted">Page {page} / {pages}</span>
      {page < pages && <Link href={href(page + 1)} rel="next" className="rounded-xl border border-line px-4 py-2 text-sm">Suivant</Link>}
    </nav>
  );
}
