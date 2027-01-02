"use client";

import { useMemo, useRef, useSyncExternalStore, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { DepthDeck } from "./deck";
import { ParcelScene } from "./parcel-scene";
import type { Motion, Stage } from "./parcels";

export type Stop = { label: string; tone: string; icon?: string | null; side?: 1 | -1; mark?: ReactNode; content: ReactNode };
/** Produits présentés par groupes : autant d'étapes qu'il en faut pour tout voir en défilant. */
export type Aisle = { title: string; tone: string; cards: ReactNode[]; link?: ReactNode };

const listen = (changed: () => void) => {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
};
/** Nombre de produits visibles d'un coup, sans avoir à défiler dans l'écran. */
const perStop = () => (window.innerWidth >= 1180 ? 4 : window.innerWidth >= 768 ? 3 : window.innerHeight >= 740 ? 4 : 2);

const isAisle = (s: Stop | Aisle): s is Aisle => "cards" in s;

/** Navigation en profondeur : chaque étape occupe l'écran, le défilement fait avancer d'une étape à l'autre. */
export function Voyage({ stops, sky = false }: { stops: (Stop | Aisle)[]; sky?: boolean }) {
  const motion = useRef<Motion>({ z: 0, speed: 0, x: 0, y: 0 });
  const fly = useRef<(i: number) => void>(() => {});
  const size = useSyncExternalStore(listen, perStop, () => 0);

  const steps = useMemo<Stop[]>(
    () =>
      stops.flatMap((s): Stop[] => {
        if (!isAisle(s)) return [s];
        const step = size || s.cards.length || 1;
        const count = Math.ceil(s.cards.length / step);
        return Array.from({ length: count }, (_, page) => {
          const group = s.cards.slice(page * step, (page + 1) * step);
          const from = page * step + 1;
          const to = from + group.length - 1;
          return {
            label: count > 1 ? `${s.title} : produits ${from} à ${to}` : s.title,
            tone: s.tone,
            content: (
              <div className="flight-content aisle">
                <header className="aisle-head">
                  {page === 0 ? <h2>{s.title}</h2> : <p className="aisle-title">{s.title}</p>}
                  {page === 0 && s.link ? s.link : count > 1 && <p className="aisle-count">{from} à {to} sur {s.cards.length}</p>}
                </header>
                <div className="aisle-arc" style={{ "--n": Math.min(s.cards.length, step, 4) } as CSSProperties}>
                  {group.map((card, k) => (
                    <div key={k} className="aisle-slot" style={{ "--k": k - (group.length - 1) / 2, "--i": k } as CSSProperties}>
                      {card}
                    </div>
                  ))}
                </div>
              </div>
            ),
          };
        });
      }),
    [stops, size],
  );
  const stages = useMemo<Stage[]>(() => steps.map((s) => ({ icon: s.icon ?? null, side: s.side ?? 0 })), [steps]);

  // Inclinaison des fiches produit vers la souris.
  function tilt(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const card = (e.target as HTMLElement).closest<HTMLElement>(".aisle-slot");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 13}deg`);
    card.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -9}deg`);
  }
  function untilt(e: PointerEvent) {
    const card = (e.target as HTMLElement).closest<HTMLElement>(".aisle-slot");
    if (!card || card.contains(e.relatedTarget as Node | null)) return;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
  }
  // Un lien marqué data-fly avance dans le parcours au lieu de changer de page.
  function board(e: MouseEvent) {
    const link = (e.target as HTMLElement).closest<HTMLElement>("[data-fly]");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    fly.current(Number(link.dataset.fly));
  }

  return (
    <div onClickCapture={board} onPointerMove={tilt} onPointerOut={untilt} className={sky ? undefined : "no-sky"}>
      <DepthDeck
        labels={steps.map((s) => s.label)}
        hints={steps.map((s) => s.label)}
        tones={steps.map((s) => s.tone)}
        marks={steps.some((s) => s.mark) ? steps.map((s) => s.mark ?? null) : undefined}
        fly={fly}
        motion={motion}
        backdrop={<ParcelScene motion={motion} stages={stages} />}
      >
        {steps.map((s, i) => (
          <div key={i} className="flight-inner">
            {s.content}
          </div>
        ))}
      </DepthDeck>
    </div>
  );
}
