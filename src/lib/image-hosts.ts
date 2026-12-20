/**
 * Domaines dont les images peuvent passer par l'optimiseur d'images de Next.js.
 * Avant : « ** » (n'importe quel site), ce qui permettait à n'importe qui d'utiliser l'optimiseur
 * de la boutique comme proxy d'images et de consommer son quota.
 * Liste établie à partir des images réellement en base au 5 décembre 2026 (produits, variantes,
 * catégories, blog) : uniquement les CDN de CJdropshipping, plus le stockage S3 de la boutique s'il est configuré.
 * Fichier sans dépendance : il est importé par next.config.ts.
 */
export const IMAGE_HOST_PATTERNS = [
  "cf.cjdropshipping.com", "oss-cf.cjdropshipping.com", "cj-product-center.oss-accelerate.aliyuncs.com",
  // AliExpress (deuxième fournisseur) : CDN officiels des photos produits.
  "ae01.alicdn.com", "ae02.alicdn.com", "ae03.alicdn.com", "ae04.alicdn.com", "ae05.alicdn.com", "ae-pic-a1.aliexpress-media.com",
] as const;

export function s3ImageHost(publicUrl = process.env.S3_PUBLIC_URL): string | null {
  if (!publicUrl) return null;
  try {
    return new URL(publicUrl).hostname;
  } catch {
    return null;
  }
}

/** true si l'URL peut être affichée par next/image (chemin local, ou https sur un domaine autorisé). */
export function isAllowedImageUrl(url: string, s3PublicUrl = process.env.S3_PUBLIC_URL): boolean {
  const u = url.trim();
  if (u.startsWith("/") && !u.startsWith("//")) return true;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (IMAGE_HOST_PATTERNS as readonly string[]).includes(host) || host === s3ImageHost(s3PublicUrl);
  } catch {
    return false;
  }
}

export const IMAGE_HOST_ERROR = `Image refusée : utilisez une image importée depuis CJdropshipping ou AliExpress, le stockage de la boutique ou un fichier du site (domaines autorisés : ${IMAGE_HOST_PATTERNS.join(", ")}).`;
