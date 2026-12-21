import type { Metadata } from "next";
import { OG_IMAGE } from "@/modules/seo/og";
import { BRAND_SUFFIX } from "./seo-text";

/**
 * Métadonnées d'une page publique : titre, description, URL canonique et partage social cohérents.
 * Next.js remplace entièrement `openGraph` hérité dès qu'une page en définit un : on recompose donc tout ici.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const full = `${title}${BRAND_SUFFIX}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "QuickShipDeals", locale: "fr_FR", url: path, title: full, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: full, description, images: [OG_IMAGE.url] },
  };
}
