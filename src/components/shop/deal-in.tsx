"use client";

import { useEffect, useRef } from "react";

/**
 * Grille dont les cartes « arrivent » en 3D au défilement : chaque carte part
 * inclinée / retournée (dans le mauvais sens) puis vient se poser à sa place,
 * dans l'ordre de lecture (gauche → droite, ligne par ligne).
 *
 * - Les styles sont dans globals.css (.deal, data-deal, .is-in, .is-done).
 * - Sans JavaScript, ou si l'utilisateur réduit les animations, les cartes
 *   s'affichent normalement (aucun état caché).
 * - Uniquement transform + opacity (composité par le GPU) ; chaque carte n'est
 *   animée qu'une fois puis rendue à son style normal.
 * - Les cartes ajoutées plus tard (filtres, pagination) sont prises en charge.
 */
export function DealIn({
  children,
  className,
  variant = "cards",
}: {
  children: React.ReactNode;
  className?: string;
  /** cards : cartes produit inclinées. flip : cartes retournées qui se remettent à l'endroit. */
  variant?: "cards" | "flip";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.dataset.ready = "1";

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = () => Array.from(root.children) as HTMLElement[];
    const finish = (el: HTMLElement) => el.classList.add("is-in", "is-done");

    if (reduce || typeof IntersectionObserver === "undefined") {
      items().forEach(finish);
      return;
    }

    const mobile = window.matchMedia("(max-width: 640px)").matches;
    const step = mobile ? 60 : 75; // décalage entre deux cartes (ms)
    const maxDelay = mobile ? 360 : 600;

    const columns = () => {
      const tpl = getComputedStyle(root).gridTemplateColumns;
      const n = tpl && tpl !== "none" ? tpl.split(" ").filter(Boolean).length : 1;
      return Math.max(1, n);
    };

    const onEnd = (e: TransitionEvent) => {
      if (e.propertyName !== "transform" || e.target !== e.currentTarget) return;
      const el = e.currentTarget as HTMLElement;
      el.classList.add("is-done");
      el.style.removeProperty("--deal-delay");
      el.removeEventListener("transitionend", onEnd);
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        entering.forEach((el, i) => {
          io.unobserve(el);
          el.style.setProperty("--deal-delay", `${Math.min(i * step, maxDelay)}ms`);
          el.addEventListener("transitionend", onEnd);
          // Filet de sécurité si transitionend ne se déclenche pas (onglet en arrière-plan…).
          window.setTimeout(() => el.classList.add("is-done"), 2000 + Math.min(i * step, maxDelay));
          el.classList.add("is-in");
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );

    const watch = (el: HTMLElement, index: number, cols: number) => {
      if (el.classList.contains("is-in")) return;
      // Côté d'arrivée selon la colonne : les cartes de gauche arrivent de la gauche, etc.
      const col = index % cols;
      const side = cols === 1 ? "c" : col < (cols - 1) / 2 ? "l" : col > (cols - 1) / 2 ? "r" : "c";
      el.dataset.side = side;
      io.observe(el);
    };

    const scan = () => {
      const cols = columns();
      items().forEach((el, i) => watch(el, i, cols));
    };
    scan();

    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={className ? `deal ${className}` : "deal"} data-deal={variant}>
      {children}
    </div>
  );
}
