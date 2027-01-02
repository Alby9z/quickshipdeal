import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import { objectImage, universeIcon, universeTone } from "./palette";

export type Chip = { slug: string; name: string; photo?: string | null };

/** Attributs lus par <Passage> : l'objet et la couleur qui emmènent le visiteur dans le rayon. */
export const dive = (universe: string, name: string) => ({
  "data-dive": universeIcon(universe),
  "data-tone": universeTone(universe),
  "data-name": name,
});

export function Mark({ icon }: { icon: string }) {
  return <Image src={objectImage(icon)} alt="" width={64} height={64} unoptimized />;
}

export function Chips({ universe, label, items }: { universe: string; label: string; items: Chip[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label={label} className="chapter-chips">
      {items.map((c) => (
        <Link key={c.slug} href={`/categorie/${c.slug}`} {...dive(universe, c.name)}>
          {c.photo && <Image src={c.photo} unoptimized={!isAllowedImageUrl(c.photo)} alt="" width={38} height={38} />}
          {c.name}
        </Link>
      ))}
    </nav>
  );
}

/** Une étape plein écran : le texte d'un côté, l'objet 3D de l'autre. */
export function Chapter({
  universe,
  side,
  href,
  name,
  children,
}: {
  universe: string;
  side: 1 | -1;
  /** Rayon ouvert en cliquant sur l'objet. */
  href?: string;
  name: string;
  children: ReactNode;
}) {
  const picture = <Image src={objectImage(universeIcon(universe))} alt="" width={640} height={640} unoptimized draggable={false} />;
  return (
    <div className="chapter" data-side={side}>
      <div className="chapter-copy">{children}</div>
      {href ? (
        <Link href={href} className="chapter-object" data-object tabIndex={-1} aria-hidden {...dive(universe, name)}>
          {picture}
        </Link>
      ) : (
        <div className="chapter-object" data-object aria-hidden>
          {picture}
        </div>
      )}
    </div>
  );
}

export function Enter({ universe, slug, name, children }: { universe: string; slug: string; name: string; children: ReactNode }) {
  return (
    <Link href={`/categorie/${slug}`} className="air-cta" {...dive(universe, name)}>
      {children} <ArrowRight size={20} aria-hidden />
    </Link>
  );
}
