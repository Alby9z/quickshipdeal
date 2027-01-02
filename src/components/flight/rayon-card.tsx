import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import { universeTint } from "./palette";
import { UniverseSymbol } from "./symbol";

const tint = (slug: string) => ({ "--tint": universeTint(slug) }) as CSSProperties;
const products = (n: number) => `${n} produit${n > 1 ? "s" : ""}`;

/** Grande carte épaisse d'un rayon : objet 3D, nombre de produits et accès direct aux sous-rayons. */
export function RayonCard({ slug, name, count, items }: { slug: string; name: string; count: number; items: { slug: string; name: string }[] }) {
  return (
    <div className="slab-hold">
      <article className="slab" data-tilt style={tint(slug)}>
        <span className="slab-edge" aria-hidden />
        <div className="slab-face">
          <Link href={`/categorie/${slug}`} className="slab-main">
            <UniverseSymbol slug={slug} />
            <h2>{name}</h2>
            <span className="slab-count">
              {products(count)} <ArrowRight size={18} aria-hidden />
            </span>
          </Link>
          {items.length > 0 && (
            <ul>
              {items.map((s) => (
                <li key={s.slug}>
                  <Link href={`/categorie/${s.slug}`}>{s.name}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>
    </div>
  );
}

/** Petite carte épaisse : un rayon (objet 3D) ou un sous-rayon (photo d'un vrai produit). */
export function RayonTile({ slug, universe, name, count, photo }: { slug: string; universe: string; name: string; count?: number; photo?: string | null }) {
  return (
    <div className="slab-hold">
      <Link href={`/categorie/${slug}`} className="slab slab-small" data-tilt style={tint(universe)}>
        <span className="slab-edge" aria-hidden />
        <span className="slab-face">
          <span className="slab-pic">
            {photo ? (
              <Image src={photo} unoptimized={!isAllowedImageUrl(photo)} alt="" fill sizes="(min-width:1024px) 200px, 45vw" />
            ) : (
              <UniverseSymbol slug={universe} />
            )}
          </span>
          <b>{name}</b>
          {count != null && <small>{products(count)}</small>}
        </span>
      </Link>
    </div>
  );
}

/** En-tête d'un rayon : fil d'Ariane, titre et objet posé sur une plateforme en rotation. */
export function RayonHero({
  universe,
  name,
  description,
  photo,
  crumbs,
}: {
  universe: string;
  name: string;
  description?: string | null;
  photo?: string | null;
  crumbs: { name: string; path: string }[];
}): ReactNode {
  return (
    <header className="rayon-hero" style={tint(universe)}>
      <div className="container-page rayon-hero-in">
        <div className="rayon-hero-text">
          <nav aria-label="Fil d'Ariane">
            {crumbs.slice(0, -1).map((c) => (
              <span key={c.path}>
                <Link href={c.path}>{c.name}</Link>
                <ChevronRight size={14} aria-hidden />
              </span>
            ))}
          </nav>
          <h1>{name}</h1>
          {description && <p>{description}</p>}
        </div>
        <div className="rayon-stage" aria-hidden>
          <div className="rayon-floor">
            <i />
            <i />
            <i />
          </div>
          <div className="rayon-turn">
            <div className="slab slab-show">
              <span className="slab-edge" />
              <span className="slab-face">
                {photo ? (
                  <Image src={photo} unoptimized={!isAllowedImageUrl(photo)} alt="" fill priority sizes="260px" />
                ) : (
                  <UniverseSymbol slug={universe} />
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
