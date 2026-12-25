import Link from "next/link";
import { Search, ShoppingBag, Heart, UserRound, Truck } from "lucide-react";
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
const HELP = [
  { href: "/suivi-commande", label: "Suivre ma commande" },
  { href: "/faq", label: "Aide" },
  { href: "/contact", label: "Contact" },
];

export async function Header() {
  const [categories, count, user, christmas] = await Promise.all([
    getNavCategories(),
    cartCount(),
    getCurrentUser(),
    getChristmas(),
  ]);
  const season = christmas.active ? { href: "/noel", label: "Idées cadeaux de Noël" } : null;
  const favorites = user ? "/compte/favoris" : "/connexion?next=%2Fcompte%2Ffavoris";
  const account = user ? (user.isStaff ? "Administration" : "Mon compte") : "Connexion";
  return (
    <header className="air-header">
      <div className="air-bar">
        <MobileMenu
          nav={[...NAV, ...HELP, { href: favorites, label: "Mes favoris" }]}
          categories={categories}
          season={season}
        />
        <Logo />
        <nav className="air-links" aria-label="Navigation principale">
          {NAV.map((n) =>
            n.href === "/boutique" && categories.length > 0 ? (
              <DesktopShopMenu
                key={n.href}
                label={n.label}
                categories={categories}
                className="air-link"
                season={season}
              />
            ) : (
              <Link key={n.href} href={n.href} className="air-link">
                {n.label}
              </Link>
            ),
          )}
        </nav>
        <form action="/recherche" role="search" className="air-search">
          <label htmlFor="q" className="sr-only">
            Rechercher un produit ou une référence
          </label>
          <input id="q" name="q" type="search" placeholder="Rechercher…" />
          <button type="submit" aria-label="Lancer la recherche">
            <Search size={18} aria-hidden />
          </button>
        </form>
        <nav className="air-tools" aria-label="Compte et panier">
          <Link className="md:hidden" href="/recherche" aria-label="Rechercher">
            <Search size={20} aria-hidden />
          </Link>
          <Link className="hidden sm:grid" href={favorites} title="Mes favoris" aria-label="Mes favoris">
            <Heart size={20} aria-hidden />
          </Link>
          <Link href={user ? (user.isStaff ? "/admin" : "/compte") : "/connexion"} title={account} aria-label={account}>
            <UserRound size={20} aria-hidden />
          </Link>
          <Link href="/panier" className="air-cart" aria-label={`Panier, ${count} article${count > 1 ? "s" : ""}`}>
            <ShoppingBag size={18} aria-hidden />
            <span>Panier</span>
            <strong>{count}</strong>
          </Link>
        </nav>
      </div>
      <div className="air-help">
        <span>
          <Truck size={15} aria-hidden />
          Paiement sécurisé par Stripe · Suivi de colis dans votre espace client
        </span>
        <nav aria-label="Liens utiles">
          {HELP.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
