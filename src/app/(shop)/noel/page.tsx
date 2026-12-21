import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { ArrowRight, Gift, Snowflake, Truck } from "lucide-react";
import { ProductGrid } from "@/components/shop/product-card";
import { Baubles, Gift3D, Snowfall } from "@/components/seasonal/christmas";
import { EmptyState } from "@/components/ui/misc";
import { christmasSelection } from "@/modules/seasonal/catalog";
import { daysUntilChristmas } from "@/modules/seasonal/christmas";
import { getChristmas } from "@/modules/seasonal/service";
import type { ProductCardData } from "@/modules/catalog/repository";

export const metadata: Metadata = pageMetadata({
  title: "Idées cadeaux de Noël",
  description: "La sélection de Noël QuickShipDeals : décorations, coffrets et idées cadeaux par budget, avec paiement sécurisé et livraison suivie.",
  path: "/noel",
});
export const revalidate = 300;

function Block({ id, eyebrow, title, text, products }: { id: string; eyebrow: string; title: string; text?: string; products: ProductCardData[] }) {
  if (products.length === 0) return null;
  return (
    <section className="container-page mt-14" aria-labelledby={id}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b3121f]">{eyebrow}</p>
      <h2 id={id} className="mt-1 text-2xl font-extrabold sm:text-3xl">{title}</h2>
      {text && <p className="mt-1 max-w-2xl text-sm text-muted">{text}</p>}
      <div className="mt-6"><ProductGrid products={products} itemClassName="tilt-3d" /></div>
    </section>
  );
}

export default async function Page() {
  const [sel, season] = await Promise.all([christmasSelection(), getChristmas()]);
  const days = daysUntilChristmas();
  const empty = !sel.christmas.length && !sel.gifts.length && !sel.under20.length && !sel.under50.length;

  return (
    <>
      <div className="relative overflow-hidden bg-gradient-to-br from-[#7d0d14] via-[#b3121f] to-[#0f5132] text-white">
        {season.snow && <Snowfall />}
        <Baubles />
        <div className="container-page relative grid items-center gap-8 py-14 sm:py-20 md:grid-cols-[1fr_auto]">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffe08a]">
              <Snowflake className="size-3.5" aria-hidden /> Noël {new Date().getFullYear()}
            </p>
            <h1 className="max-w-3xl text-3xl font-extrabold text-white sm:text-5xl">Idées cadeaux de Noël</h1>
            <p className="mt-4 max-w-2xl text-white/85">
              Décorations, coffrets et petits plaisirs choisis dans notre catalogue.
              {days != null && days > 0 && <> Plus que <strong>{days} jour{days > 1 ? "s" : ""}</strong> avant Noël.</>}
            </p>
            <p className="mt-3 flex max-w-2xl items-start gap-2 text-sm text-white/75">
              <Truck className="mt-0.5 size-4 shrink-0" aria-hidden />
              Chaque fiche produit indique son délai de livraison estimé : vérifiez-le avant de commander un cadeau pour le 24 décembre.
            </p>
          </div>
          <Gift3D className="justify-self-center" />
        </div>
      </div>

      {empty ? (
        <section className="container-page mt-14">
          <EmptyState icon={<Gift className="size-7" aria-hidden />} title="La sélection de Noël arrive">
            Nos idées cadeaux sont en cours de préparation. En attendant, parcourez toute la boutique.
          </EmptyState>
        </section>
      ) : (
        <>
          <Block id="noel-ambiance" eyebrow="Ambiance de fête" title="L'esprit de Noël" products={sel.christmas} />
          <Block id="noel-coffrets" eyebrow="Prêts à offrir" title="Coffrets et sets cadeaux" products={sel.gifts} />
          <Block id="noel-20" eyebrow="Petits budgets" title="Cadeaux à 20 € ou moins" text="De jolies attentions pour garnir le pied du sapin sans se ruiner." products={sel.under20} />
          <Block id="noel-50" eyebrow="Pour faire plaisir" title="Cadeaux de 20 à 50 €" products={sel.under50} />
        </>
      )}

      <section className="container-page mt-16">
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="font-display text-lg font-extrabold text-night-900">Vous cherchez autre chose ?</p>
            <p className="text-sm text-muted">Tout le catalogue reste disponible, avec paiement sécurisé et suivi de colis.</p>
          </div>
          <Link href="/boutique" className="inline-flex items-center gap-1 font-semibold text-electric-500 hover:underline">
            Toute la boutique <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
