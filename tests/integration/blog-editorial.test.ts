import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { applyEditorialPosts, EDITORIAL_POSTS } from "@/modules/blog/editorial";
import { productSlugsInContent } from "@/modules/blog/queries";

beforeEach(resetDb);

async function publishCited(except?: string) {
  const slugs = new Set(EDITORIAL_POSTS.flatMap((p) => [...productSlugsInContent(p.content), p.coverProduct]));
  let n = 0;
  for (const slug of slugs) {
    if (slug === except) continue;
    n++;
    await db.product.create({ data: { name: slug, slug, sku: `ED-${n}`, priceCents: 1990, status: "PUBLISHED", images: { create: { url: `https://img.test/${slug}.jpg`, alt: slug } } } });
  }
}

describe("application des articles éditoriaux", () => {
  it("crée les articles en brouillon puis les publie, avec image et SEO, sans écraser une modification manuelle", async () => {
    await publishCited();
    const first = await applyEditorialPosts({ publish: false });
    expect(first.every((r) => r.status === "created")).toBe(true);
    expect(await db.blogPost.count({ where: { status: "DRAFT" } })).toBe(EDITORIAL_POSTS.length);

    const p0 = EDITORIAL_POSTS[0]!;
    await db.blogPost.update({ where: { slug: p0.slug }, data: { tags: ["modifié"] } });
    const second = await applyEditorialPosts({ publish: true, refresh: true });
    expect(second.find((r) => r.slug === p0.slug)?.status).toBe("unchanged");
    const post = await db.blogPost.findUniqueOrThrow({ where: { slug: EDITORIAL_POSTS[1]!.slug }, include: { seo: true, category: true } });
    expect(post.status).toBe("PUBLISHED");
    expect(post.coverUrl).toBe(`https://img.test/${EDITORIAL_POSTS[1]!.coverProduct}.jpg`);
    expect(post.seo?.title).toBe(EDITORIAL_POSTS[1]!.seoTitle);
    expect(post.category?.slug).toBe(EDITORIAL_POSTS[1]!.category);
  });

  it("bloque un article dont un produit cité n'est plus en ligne", async () => {
    const missing = productSlugsInContent(EDITORIAL_POSTS[2]!.content)[0]!;
    await publishCited(missing);
    const r = await applyEditorialPosts({ publish: true });
    expect(r.find((x) => x.slug === EDITORIAL_POSTS[2]!.slug)).toMatchObject({ status: "blocked" });
    expect(await db.blogPost.findUnique({ where: { slug: EDITORIAL_POSTS[2]!.slug } })).toBeNull();
  });
});
