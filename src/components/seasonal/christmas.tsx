import Link from "next/link";
import { ArrowRight, Gift, Snowflake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { daysUntilChristmas } from "@/modules/seasonal/christmas";

/**
 * Décor de Noël en CSS pur (rendu serveur, aucun JavaScript envoyé au navigateur) :
 * - neige : 18 flocons sur ordinateur, 8 sur mobile ;
 * - tout est coupé si l'appareil demande moins d'animations (prefers-reduced-motion).
 * Positions fixes (pas d'aléatoire) : rendu identique serveur / client, aucun décalage de mise en page.
 */
const FLAKES = [
  [4, 11, -2, 5, 14], [12, 14, -9, 4, 10], [20, 9, -4, 7, 20], [28, 13, -11, 5, 12], [36, 10, -6, 6, 18],
  [44, 15, -1, 4, 9], [52, 12, -8, 6, 16], [60, 9.5, -3, 5, 22], [68, 14, -12, 7, 14], [76, 11, -5, 4, 10],
  [84, 13, -7, 6, 18], [92, 10, -10, 5, 12], [8, 16, -13, 3, 8], [32, 17, -14, 3, 8], [56, 16, -2.5, 3, 8],
  [72, 18, -9.5, 3, 8], [88, 15, -6.5, 4, 10], [48, 19, -15, 3, 8],
] as const;

export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden>
      {FLAKES.map(([left, d, delay, s, drift], i) => (
        <span
          key={i}
          className="snowflake"
          style={{ left: `${left}%`, ["--d" as string]: `${d}s`, ["--delay" as string]: `${delay}s`, ["--s" as string]: `${s}px`, ["--drift" as string]: `${drift}px` }}
        />
      ))}
    </div>
  );
}

/** Paquet cadeau en 3D (cube CSS) : tourne lentement et flotte. */
export function Gift3D({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden>
      <div className="gift3d mx-auto">
        <div className="gift3d-float">
          <div className="gift3d-box">
            <span className="gift3d-face f-front" />
            <span className="gift3d-face f-back" />
            <span className="gift3d-face f-right" />
            <span className="gift3d-face f-left" />
            <span className="gift3d-face f-top" />
            <span className="gift3d-face f-bottom" />
            <span className="gift3d-bow" />
          </div>
        </div>
      </div>
      <div className="gift3d-shadow" />
    </div>
  );
}

const BAUBLES = [
  { left: "6%", len: 34, b: 24, c: "#e0262f", d: 4.5, delay: -1 },
  { left: "18%", len: 58, b: 30, c: "#f6c445", d: 5.5, delay: -3 },
  { left: "82%", len: 44, b: 26, c: "#1f8a4c", d: 5, delay: -2 },
  { left: "93%", len: 26, b: 20, c: "#4b8bff", d: 4, delay: -0.5 },
];

/** Boules suspendues en haut d'un bloc (masquées sur mobile pour ne rien gêner). */
export function Baubles() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-24 sm:block" aria-hidden>
      {BAUBLES.map((b) => (
        <span key={b.left} className="bauble" style={{ left: b.left, ["--len" as string]: `${b.len}px`, ["--b" as string]: `${b.b}px`, ["--c" as string]: b.c, ["--d" as string]: `${b.d}s`, ["--delay" as string]: `${b.delay}s` }}>
          <span />
        </span>
      ))}
    </div>
  );
}

/** Bloc de Noël de la page d'accueil : compte à rebours, cadeau 3D et accès à la sélection de Noël. */
export function ChristmasHomeBanner({ snow }: { snow: boolean }) {
  const days = daysUntilChristmas();
  return (
    <section className="container-page mt-12" aria-labelledby="noel-title">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7d0d14] via-[#b3121f] to-[#0f5132] p-6 pt-10 text-white shadow-lift sm:p-10 sm:pt-14">
        {snow && <Snowfall />}
        <Baubles />
        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]">
              <Snowflake className="size-3.5" aria-hidden />
              Spécial Noël
            </p>
            <h2 id="noel-title" className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
              Des idées cadeaux pour tous,
              <br />
              <span className="text-[#ffe08a]">à tous les prix.</span>
            </h2>
            <p className="mt-3 max-w-xl text-white/85">
              Décorations, coffrets et petits plaisirs : notre sélection de Noël réunit les produits de la boutique qui font de beaux cadeaux.
              {days != null && days > 0 && (
                <> Plus que <strong className="text-white">{days} jour{days > 1 ? "s" : ""}</strong> avant Noël.</>
              )}
              {days === 0 && <> Joyeux Noël !</>}
            </p>
            <p className="mt-2 text-sm text-white/70">
              Le délai de livraison estimé est indiqué sur chaque fiche produit : vérifiez-le avant de commander pour le jour J.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-white text-[#b3121f] hover:bg-white/90">
                <Link href="/noel">
                  <Gift aria-hidden />
                  Voir la sélection de Noël
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-white/5 text-white hover:bg-white/15">
                <Link href="/promotions">Promotions en cours</Link>
              </Button>
            </div>
          </div>
          <Gift3D className="justify-self-center py-4 md:px-10" />
        </div>
      </div>
    </section>
  );
}
