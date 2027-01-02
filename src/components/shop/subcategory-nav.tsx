import Link from "next/link";
import { cn } from "@/lib/utils";

type Item = { id: string; name: string; slug: string };

/**
 * Pastilles de navigation sous l'en-tête d'une catégorie.
 * Univers : « Tout » + ses sous-catégories. Sous-catégorie : « Tout l'univers » + les sous-catégories sœurs.
 */
export function SubcategoryNav({ current, parent, items }: { current: string; parent: { name: string; slug: string } | null; items: Item[] }) {
  if (items.length === 0) return null;
  const allSlug = parent?.slug ?? current;
  const chip = (active: boolean) =>
    cn(
      "block shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition",
      active ? "border-night-900 bg-night-900 text-white" : "border-line bg-white text-night-900 hover:border-night-900/40",
    );
  return (
    <nav aria-label={parent ? `Sous-catégories de ${parent.name}` : "Sous-catégories"} className="container-page mt-6">
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible">
        <li className="shrink-0">
          <Link href={`/categorie/${allSlug}`} className={chip(current === allSlug)} aria-current={current === allSlug ? "page" : undefined}>
            {parent ? `Tout l'univers ${parent.name}` : "Tout"}
          </Link>
        </li>
        {items.map((i) => (
          <li key={i.id} className="shrink-0">
            <Link href={`/categorie/${i.slug}`} className={chip(current === i.slug)} aria-current={current === i.slug ? "page" : undefined}>
              {i.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
