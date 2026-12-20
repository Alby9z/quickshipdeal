"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleHelp,
  Clock,
  Lightbulb,
  MapPinned,
  MessagesSquare,
  Package,
  PackageOpen,
  RotateCcw,
  Truck,
  UserRound,
  type LucideIcon,
} from "lucide-react";

const ICONS = {
  package: Package,
  mapPinned: MapPinned,
  rotate: RotateCcw,
  packageOpen: PackageOpen,
  truck: Truck,
  clock: Clock,
  help: CircleHelp,
  lightbulb: Lightbulb,
  user: UserRound,
  messages: MessagesSquare,
} satisfies Record<string, LucideIcon>;

export type FlipShortcut = {
  href: string;
  icon: keyof typeof ICONS;
  /** Icône affichée au dos de la carte (différente du recto). */
  backIcon: keyof typeof ICONS;
  title: string;
  text: string;
  /** 3 points courts (≈ 30 caractères) pour garder la taille de la carte. */
  details: string[];
};

/**
 * Raccourcis bleu nuit qui se retournent : au survol (souris), au focus (clavier),
 * au premier toucher (mobile ; le second toucher ouvre la page).
 * Les deux faces partagent la même case : la carte ne grandit pas.
 */
export function FlipShortcuts({ items }: { items: FlipShortcut[] }) {
  const [flipped, setFlipped] = useState<string | null>(null);

  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {items.map((s) => {
        const Front = ICONS[s.icon];
        const Back = ICONS[s.backIcon];
        return (
          <li key={s.href} className={`flip-card h-full ${flipped === s.href ? "is-flipped" : ""}`}>
            <Link
              href={s.href}
              onClick={(e) => {
                // Écran tactile : le premier toucher retourne la carte, le second ouvre la page.
                if (window.matchMedia("(hover: none)").matches && flipped !== s.href) {
                  e.preventDefault();
                  setFlipped(s.href);
                }
              }}
              className="flip-inner grid h-full rounded-2xl"
            >
              <span className="flip-face flex flex-col rounded-2xl border border-[#1B2948] bg-night-950 p-4 shadow-card [grid-area:1/1]">
                <span className="grid size-10 place-items-center rounded-xl bg-orange-500/15 text-[#FF7900]">
                  <Front className="size-5" aria-hidden />
                </span>
                <span className="mt-3 font-semibold text-white">{s.title}</span>
                <span className="mt-1 text-xs text-white/70">{s.text}</span>
              </span>
              <span className="flip-face flip-back flex flex-col rounded-2xl border border-[#FF7900]/60 bg-gradient-to-br from-night-900 to-night-950 p-4 shadow-card [grid-area:1/1]">
                <span className="flex items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#FF7900] text-white">
                    <Back className="size-4" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-white">{s.title}</span>
                </span>
                <span className="mt-2 space-y-0.5 text-xs leading-snug text-white/85">
                  {s.details.map((d) => (
                    <span key={d} className="flex gap-1.5">
                      <span className="mt-[5px] size-1 shrink-0 rounded-full bg-[#FF7900]" aria-hidden />
                      <span>{d}</span>
                    </span>
                  ))}
                </span>
                <span className="mt-auto flex items-center gap-1 pt-2 text-xs font-semibold text-[#FF9A4D]">
                  Y aller <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
