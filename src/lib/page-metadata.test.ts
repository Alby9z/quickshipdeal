import { describe, expect, it } from "vitest";
import { pageMetadata } from "./page-metadata";
import { OG_IMAGE } from "@/modules/seo/og";

describe("Métadonnées SEO et partage social", () => {
  it("conserve un canonique unique et les mêmes titres/descriptions sur les plateformes", () => {
    const meta = pageMetadata({ title: "Bijoux", description: "Sélection de bijoux", path: "/categorie/bijoux", image: { url: "/bijoux.jpg", alt: "Bijoux" } });
    expect(meta).toMatchObject({
      title: "Bijoux", description: "Sélection de bijoux",
      alternates: { canonical: "/categorie/bijoux" },
      openGraph: { title: "Bijoux | QuickShipDeals", description: "Sélection de bijoux", url: "/categorie/bijoux", images: [{ url: "/bijoux.jpg", alt: "Bijoux" }] },
      twitter: { title: "Bijoux | QuickShipDeals", description: "Sélection de bijoux", images: ["/bijoux.jpg"] },
    });
  });
  it("ne rajoute pas de suffixe à un titre absolu et assure une image de secours", () => {
    const meta = pageMetadata({ title: { absolute: "Un titre absolu" }, path: "/blog/article" });
    expect(meta).toMatchObject({ title: { absolute: "Un titre absolu" }, openGraph: { title: "Un titre absolu", images: [OG_IMAGE] }, twitter: { title: "Un titre absolu", images: [OG_IMAGE.url] } });
  });
});