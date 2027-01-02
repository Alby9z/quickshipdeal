import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Chapter, Chips, Enter, Mark } from "./chapter";
import { universeIcon, universeTone } from "./palette";
import type { Stop } from "./voyage";

type Rayon = { slug: string; name: string; description: string | null; count: number; children: { slug: string; name: string }[] };

/** Une étape par rayon : on les traverse un par un en défilant. */
export function rayonStops(rayons: Rayon[]): Stop[] {
  return rayons.map((r, i) => {
    const side = i % 2 ? -1 : 1;
    const icon = universeIcon(r.slug);
    return {
      label: r.name,
      tone: universeTone(r.slug),
      icon,
      side,
      mark: <Mark icon={icon} />,
      content: (
        <Chapter universe={r.slug} side={side} name={r.name} href={r.count ? `/categorie/${r.slug}` : undefined}>
          <h2>{r.name}</h2>
          {r.description && <p>{r.description}</p>}
          {r.count > 0 ? (
            <>
              <Chips universe={r.slug} label={`Sous-rayons : ${r.name}`} items={r.children} />
              <div className="chapter-actions">
                <Enter universe={r.slug} slug={r.slug} name={r.name}>
                  Entrer dans le rayon
                </Enter>
                <span>
                  {r.count} produit{r.count > 1 ? "s" : ""}
                </span>
              </div>
            </>
          ) : (
            <div className="chapter-actions">
              <Link href="/newsletter" className="air-cta">
                Être prévenu de l’ouverture <ArrowRight size={20} aria-hidden />
              </Link>
              <span>Bientôt disponible</span>
            </div>
          )}
        </Chapter>
      ),
    };
  });
}
