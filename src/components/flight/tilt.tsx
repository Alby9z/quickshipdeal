"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Incline vers la souris tous les éléments [data-tilt] qu'il contient. Rien au doigt ni en mouvement réduit. */
export function Tilt({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let card: HTMLElement | null = null;
    const rest = () => {
      card?.style.setProperty("--rx", "0");
      card?.style.setProperty("--ry", "0");
      card = null;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const next = (e.target as HTMLElement).closest<HTMLElement>("[data-tilt]");
      if (next !== card) rest();
      card = next;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--ry", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      card.style.setProperty("--rx", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", rest);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", rest);
    };
  }, []);
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
