import Link from "next/link";
import { Megaphone, Snowflake } from "lucide-react";
import { activeTickerItems, type TickerItem } from "@/modules/banners/service";
import { getChristmas } from "@/modules/seasonal/service";
import { cn } from "@/lib/utils";

/** Message de saison ajouté au bandeau pendant la période de Noël (aucune promesse de prix ni de délai). */
const CHRISTMAS_ITEM: TickerItem = { id: "noel", text: "🎄 C'est bientôt Noël : découvrez nos idées cadeaux", href: "/noel", linkLabel: "Voir la sélection", external: false };

function Item({ item, hidden = false }: { item: TickerItem; hidden?: boolean }) {
  const content = (
    <>
      <span>{item.text}</span>
      {item.href && item.linkLabel && <span className="font-bold underline underline-offset-2">{item.linkLabel}</span>}
    </>
  );
  const cls = "inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-6 text-xs font-semibold sm:text-sm";
  if (!item.href) return <span className={cls} aria-hidden={hidden || undefined}>{content}</span>;
  return item.external ? (
    <a href={item.href} className={`${cls} hover:underline`} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined} rel="noopener">{content}</a>
  ) : (
    <Link href={item.href} className={`${cls} hover:underline`} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined}>{content}</Link>
  );
}

/**
 * Bandeau défilant au-dessus de l'en-tête (non collant : il disparaît au défilement et ne masque rien).
 * Un seul message : affichage fixe centré. Plusieurs : défilement continu, en pause au survol ou au clavier.
 * Mouvement réduit demandé par le système : pas d'animation, défilement manuel.
 */
export async function AnnouncementTicker() {
  const [dbItems, christmas] = await Promise.all([activeTickerItems().catch(() => []), getChristmas()]);
  const items = christmas.active && !dbItems.some((i) => i.href === "/noel") ? [CHRISTMAS_ITEM, ...dbItems] : dbItems;
  if (items.length === 0) return null;
  const Icon = christmas.active ? Snowflake : Megaphone;
  const single = items.length === 1;
  return (
    <div
      className={cn("relative text-white", christmas.active ? "bg-gradient-to-r from-[#a3121b] via-[#c81e28] to-[#0f6b3a]" : "bg-orange-500")}
      role="region"
      data-shop-ticker
      aria-label="Informations et offres"
    >
      <div className="container-page flex h-9 items-center gap-2 overflow-hidden">
        <Icon className="hidden size-4 shrink-0 sm:block" aria-hidden />
        {single ? (
          <div className="flex min-w-0 flex-1 justify-center overflow-x-auto"><Item item={items[0]!} /></div>
        ) : (
          <div className="ticker group relative min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto">
            <div className="ticker-track flex w-max group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]" style={{ ["--ticker-duration" as string]: `${Math.max(20, items.length * 9)}s` }}>
              {items.map((i) => <Item key={i.id} item={i} />)}
              <span className="contents motion-reduce:hidden">{items.map((i) => <Item key={`${i.id}-copy`} item={i} hidden />)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
