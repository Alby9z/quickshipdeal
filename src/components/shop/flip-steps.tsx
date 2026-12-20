"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { DealIn } from "./deal-in";

export type FlipStep = {
  title: string;
  text: string;
  /** Dos de la carte : 3 points courts (≈ 45 caractères max chacun) pour garder la même taille. */
  details: string[];
  link: { href: string; label: string };
};

/**
 * Cartes « Comment ça marche » qui se retournent :
 * - ordinateur : au survol de la souris ;
 * - mobile / tactile : au toucher (un deuxième toucher la remet à l'endroit) ;
 * - clavier : quand le lien du dos reçoit le focus.
 * Les deux faces sont empilées dans la même case de grille : la carte prend la hauteur
 * de la face la plus haute, elle ne grandit pas en se retournant.
 */
export function FlipSteps({ steps }: { steps: FlipStep[] }) {
  const [flipped, setFlipped] = useState<number | null>(null);

  return (
    <DealIn className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
      {steps.map((s, i) => (
        <div
          key={s.title}
          className={`flip-card group relative cursor-pointer select-none ${flipped === i ? "is-flipped" : ""}`}
          onClick={(e) => {
            // Un clic sur le lien du dos doit naviguer, pas retourner la carte.
            if ((e.target as HTMLElement).closest("a")) return;
            setFlipped(flipped === i ? null : i);
          }}
        >
          <div className="flip-inner grid">
            {/* Recto */}
            <div className="flip-face rounded-2xl border border-[#1B2948] bg-[#080F25] p-5 shadow-card [grid-area:1/1]">
              <div className="flex items-start justify-between">
                <span className="inline-block font-display text-4xl font-extrabold text-[#FF7900] [text-shadow:1px_2px_0px_#C85B00,2px_4px_6px_rgba(255,121,0,0.25)]">
                  0{i + 1}
                </span>
                <RotateCw className="mt-1 size-4 text-white/35 transition-colors group-hover:text-[#FF7900]" aria-hidden />
              </div>
              <p className="mt-2 font-bold text-white">{s.title}</p>
              <p className="mt-1 text-sm text-white/75">{s.text}</p>
              <p className="mt-3 text-[11px] font-medium text-white/40">
                <span className="hidden [@media(hover:hover)]:inline">Survolez pour en savoir plus</span>
                <span className="[@media(hover:hover)]:hidden">Touchez pour en savoir plus</span>
              </p>
            </div>
            {/* Verso */}
            <div className="flip-face flip-back flex flex-col rounded-2xl border border-[#FF7900]/60 bg-gradient-to-br from-[#0B1B3F] to-[#080F25] p-5 shadow-card [grid-area:1/1]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF7900]">
                0{i + 1} · {s.title}
              </p>
              <ul className="mt-2 space-y-1 text-[13px] leading-snug text-white/85">
                {s.details.map((d) => (
                  <li key={d} className="flex gap-2">
                    <span className="mt-[6px] size-1.5 shrink-0 rounded-full bg-[#FF7900]" aria-hidden />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              <Link
                href={s.link.href}
                className="mt-auto pt-2 text-[13px] font-semibold text-[#FF9A4D] hover:underline"
              >
                {s.link.label} →
              </Link>
            </div>
          </div>
        </div>
      ))}
    </DealIn>
  );
}
