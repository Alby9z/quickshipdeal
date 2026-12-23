import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Baby,
  Briefcase,
  Hammer,
  Laptop,
  Lamp,
  PawPrint,
  Shirt,
  Sparkles,
  Tent,
  type LucideIcon,
} from "lucide-react";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import { universeVisual, type UniverseIcon } from "@/modules/catalog/universe-visuals";
import type { MouseEventHandler } from "react";

const ICONS: Record<UniverseIcon, LucideIcon> = {
  paw: PawPrint,
  tent: Tent,
  lamp: Lamp,
  laptop: Laptop,
  sparkles: Sparkles,
  shirt: Shirt,
  briefcase: Briefcase,
  hammer: Hammer,
  baby: Baby,
};

/** Carte d'univers de l'accueil : photo produit, badge d'icône coloré propre à la catégorie, nom et nombre de produits. */
export function UniverseCard({
  slug,
  name,
  count,
  coverUrl,
  priority = false,
  onClick,
}: {
  slug: string;
  name: string;
  count: number;
  coverUrl: string | null;
  priority?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const v = universeVisual(slug);
  const Icon = ICONS[v.icon];
  return (
    <Link
      href={`/categorie/${slug}`}
      onClick={onClick}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className={`relative aspect-[4/3] overflow-hidden lg:aspect-[16/10] bg-gradient-to-br ${v.fallback}`}>
        {coverUrl ? (
          <Image
            src={coverUrl}
            unoptimized={!isAllowedImageUrl(coverUrl)}
            alt=""
            fill
            priority={priority}
            sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <Icon className="absolute inset-0 m-auto size-12 text-night-900/20" aria-hidden />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night-950/25 to-transparent" />
      </div>
      <div className="relative flex flex-1 flex-col px-4 pb-4 pt-6 sm:px-5 sm:pt-7">
        <span
          className={`absolute -top-5 left-4 grid size-10 place-items-center rounded-xl shadow-lift ring-4 ring-white sm:-top-6 sm:left-5 sm:size-12 sm:rounded-2xl ${v.badge}`}
        >
          <Icon className="size-5 sm:size-6" strokeWidth={2} aria-hidden />
        </span>
        <p className="font-bold leading-snug text-night-900 group-hover:text-electric-500">
          {name}
        </p>
        <p className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted">
          <span>
            {count} produit{count > 1 ? "s" : ""}
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-electric-500 transition group-hover:translate-x-0.5"
            aria-hidden
          />
        </p>
      </div>
    </Link>
  );
}
