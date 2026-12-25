import type { Metadata } from "next";
import { OG_IMAGE } from "@/modules/seo/og";
import { BRAND_SUFFIX } from "./seo-text";

/**
 * Métadonnées d'une page publique : titre, description, URL canonique et partage social cohérents.
 * Next.js remplace entièrement `openGraph` hérité dès qu'une page en définit un : on recompose donc tout ici.
 */
export function pageMetadata({ title, description, path, image }: { title: string | { absolute: string }; description?: string; path: string; image?: { url: string; alt?: string } }): Metadata {
  const full = typeof title === "string" ? `${title}${BRAND_SUFFIX}` : title.absolute;
  const socialImage = image ?? OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "QuickShipDeals", locale: "fr_FR", url: path, title: full, description, images: [socialImage] },
    twitter: { card: "summary_large_image", title: full, description, images: [socialImage.url] },
  };
}
