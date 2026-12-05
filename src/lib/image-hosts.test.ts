import { describe, expect, it } from "vitest";
import { IMAGE_HOST_PATTERNS, isAllowedImageUrl } from "./image-hosts";
import config from "../../next.config";

describe("domaines d'images autorisés", () => {
  it("accepte les CDN CJ et les fichiers locaux", () => {
    expect(isAllowedImageUrl("https://cf.cjdropshipping.com/a/b.jpg")).toBe(true);
    expect(isAllowedImageUrl("https://oss-cf.cjdropshipping.com/x.png")).toBe(true);
    expect(isAllowedImageUrl("https://cj-product-center.oss-accelerate.aliyuncs.com/p.jpg")).toBe(true);
    expect(isAllowedImageUrl("/icons/x.webp")).toBe(true);
  });
  it("refuse tout autre site, le http et les URL relatives au protocole", () => {
    expect(isAllowedImageUrl("https://evil.example/x.jpg")).toBe(false);
    expect(isAllowedImageUrl("https://cf.cjdropshipping.com.evil.example/x.jpg")).toBe(false);
    expect(isAllowedImageUrl("https://other.oss-accelerate.aliyuncs.com/x.jpg")).toBe(false);
    expect(isAllowedImageUrl("http://cf.cjdropshipping.com/x.jpg")).toBe(false);
    expect(isAllowedImageUrl("//evil.example/x.jpg")).toBe(false);
    expect(isAllowedImageUrl("pas une url")).toBe(false);
  });
  it("accepte le stockage S3 de la boutique s'il est configuré", () => {
    expect(isAllowedImageUrl("https://media.example.test/p.jpg", "https://media.example.test")).toBe(true);
    expect(isAllowedImageUrl("https://media.example.test/p.jpg", undefined)).toBe(false);
  });
  it("next.config n'autorise plus « ** » pour l'optimiseur d'images", () => {
    const hosts = (config.images?.remotePatterns ?? []).map((r) => (typeof r === "object" && "hostname" in r ? r.hostname : String(r)));
    expect(hosts).not.toContain("**");
    for (const h of IMAGE_HOST_PATTERNS) expect(hosts).toContain(h);
  });
});
