
import Image from "next/image";
import Link from "next/link";
import { Search, ShoppingBag, Heart, Truck } from "lucide-react";
import { getNavCategories } from "@/modules/catalog/repository";
import { cartCount } from "@/modules/cart/service";
import { getCurrentUser } from "@/modules/auth/session";
import { Logo } from "./logo";
import { DesktopShopMenu, MobileMenu } from "./shop-menu";
import { getChristmas } from "@/modules/seasonal/service";

const NAV = [
  { href: "/boutique", label: "Boutique" },
  { href: "/nouveautes", label: "Nouveautés" },
  { href: "/meilleures-ventes", label: "Meilleures ventes" },
  { href: "/promotions", label: "Promotions" },
  { href: "/blog", label: "Blog" },
];

const NAV_LINK = "rounded-lg px-3 py-1.5 font-medium text-night-900 hover:bg-surface";

export async function Header() {
  const [categories, count, user, christmas] = await Promise.all([getNavCategories(), cartCount(), getCurrentUser(), getChristmas()]);
  // Seul ajout autorisé à la navigation : un lien de saison dans le menu Boutique.
  const season = christmas.active ? { href: "/noel", label: "Idées cadeaux de Noël" } : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur-xl">
      <div className="hidden bg-night-900 text-white/80 sm:block">
        <div className="container-page flex h-9 items-center justify-between text-xs">
          <p className="flex items-center gap-2">
            <Truck className="size-3.5 text-orange-500" aria-hidden />
            Paiement sécurisé par Stripe · Suivi de colis dans votre espace client
          </p>
          <nav className="flex gap-5" aria-label="Liens utiles">
            <Link href="/suivi-commande" className="hover:text-white">Suivre ma commande</Link>
            <Link href="/faq" className="hover:text-white">Aide</Link>
            <Link href="/contact" className="hover:text-white">Contact</Link>
          </nav>
        </div>
      </div>

      <div className="container-page flex h-18 items-center gap-2 py-3 sm:gap-4">
        <MobileMenu nav={NAV} categories={categories} season={season} />
        <Logo />

        <form action="/recherche" role="search" className="relative mx-auto hidden max-w-xl flex-1 md:block">
          <label htmlFor="q" className="sr-only">Rechercher un produit</label>
          <input
            id="q"
            name="q"
            type="search"
            placeholder="Rechercher un produit, une référence…"
            className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-sm transition focus:border-electric-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-electric-500/15"
          />
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </form>

        <nav className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1" aria-label="Compte et panier">
          <Link href="/recherche" className="grid size-10 place-items-center rounded-xl hover:bg-surface md:hidden" aria-label="Rechercher">
            <Search className="size-5" aria-hidden />
          </Link>

          <Link href="/compte/favoris" className="hidden size-10 place-items-center rounded-xl hover:bg-surface sm:grid" aria-label="Mes favoris">
            <Heart className="size-5" aria-hidden />
          </Link>

          <Link
            href={user ? (user.isStaff ? "/admin" : "/compte") : "/connexion"}
            className="flex h-10 items-center gap-2 rounded-xl px-2.5 hover:bg-surface"
            aria-label={user ? "Mon compte" : "Se connecter"}
          >
            <Image
              src="/icons/user-avatar-3d.webp"
              alt=""
              width={36}
              height={36}
              className="size-9 shrink-0 object-contain"
            />
            <span className="hidden text-sm font-medium lg:inline">
              {user ? (user.isStaff ? "Administration" : "Mon compte") : "Connexion"}
            </span>
          </Link>

          <Link
            href="/panier"
            className="relative flex h-10 items-center gap-1.5 rounded-xl bg-night-900 px-2.5 text-white sm:gap-2 sm:px-3.5 hover:bg-night-800"
            aria-label={`Panier, ${count} article${count > 1 ? "s" : ""}`}
          >
            <ShoppingBag className="size-5" aria-hidden />
            <span className="text-sm font-semibold">{count}</span>
          </Link>
        </nav>
      </div>

      <nav className="relative hidden border-t border-line/70 lg:block" aria-label="Navigation principale">
        <div className="container-page flex h-12 items-center gap-1 text-sm">
          {NAV.map((n) =>
            n.href === "/boutique" && categories.length > 0 ? (
              <DesktopShopMenu key={n.href} label={n.label} categories={categories} className={NAV_LINK} season={season} />
            ) : (
              <Link key={n.href} href={n.href} className={NAV_LINK}>{n.label}</Link>
            ),
          )}
        </div>
      </nav>
    </header>
  );
}
