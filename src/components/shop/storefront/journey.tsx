"use client";

import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import styles from "./storefront.module.css";

const STOPS = [
  { id: "vitrine", label: "Vitrine" },
  { id: "boutique", label: "Boutique" },
  { id: "categories", label: "Catégories" },
  { id: "nouveautes", label: "Nouveautés" },
  { id: "magasins", label: "Magasins" },
] as const;

export function ShopJourney({ panels }: { panels: Record<(typeof STOPS)[number]["id"], ReactNode> }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);

  function geometry() {
    const sticky = stage.current!;
    const track = root.current!;
    return {
      start: track.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(sticky).top),
      step: (track.offsetHeight - sticky.offsetHeight) / (STOPS.length - 1),
    };
  }

  useEffect(() => {
    const linear = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 490px)");
    function updateMode() {
      setEnhanced(!linear.matches);
    }
    updateMode();
    linear.addEventListener("change", updateMode);
    return () => linear.removeEventListener("change", updateMode);
  }, []);

  useEffect(() => {
    if (!enhanced) return;
    const track = root.current!;
    let frame = 0;
    let layout = geometry();

    function update() {
      frame = 0;
      if (document.querySelector("dialog[data-storefront-category][open]")) return;
      const progress = (window.scrollY - layout.start) / layout.step;
      const index = Math.max(0, Math.min(STOPS.length - 1, Math.round(progress)));
      const { id } = STOPS[index]!;
      const focusedPanel = document.activeElement?.closest<HTMLElement>("[data-journey-panel]");
      if (focusedPanel && root.current?.contains(focusedPanel) && focusedPanel.id !== id) {
        nav.current?.querySelector<HTMLAnchorElement>(`[href="#${id}"]`)?.focus({ preventScroll: true });
      }
      setActive(index);
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function onResize() {
      layout = geometry();
      onScroll();
    }

    function followHash() {
      const index = STOPS.findIndex(({ id }) => location.hash === `#${id}`);
      if (index >= 0) window.scrollTo({ top: layout.start + index * layout.step, behavior: "instant" });
      onScroll();
    }

    const observer = new ResizeObserver(onResize);
    observer.observe(track);
    followHash();
    // Afficher le premier plan à sa place avant d'activer les transitions entre les étapes.
    let motionFrame = requestAnimationFrame(() => {
      motionFrame = requestAnimationFrame(() => { track.dataset.motion = ""; });
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", followHash);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(motionFrame);
      delete track.dataset.motion;
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", followHash);
    };
  }, [enhanced]);

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (!enhanced || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const index = STOPS.findIndex(({ id }) => link?.getAttribute("href") === `#${id}`);
    if (index < 0) return;
    event.preventDefault();
    if (location.hash !== link!.hash) history.pushState(null, "", link!.hash);
    nav.current?.querySelector<HTMLAnchorElement>(`[href="${link!.hash}"]`)?.focus({ preventScroll: true });
    const { start, step } = geometry();
    window.scrollTo({ top: start + index * step, behavior: "smooth" });
  }

  const previous = STOPS[active - 1];
  const next = STOPS[active + 1];

  return (
    <div ref={root} className={styles.journey} data-depth={enhanced ? "" : undefined} onClick={navigate}>
      <div ref={stage} className={styles.stage}>
        <div className={styles.viewport}>
          {STOPS.map(({ id }, index) => (
            <section
              key={id}
              id={id}
              aria-labelledby={`${id}-titre`}
              data-journey-panel
              data-position={index === active ? "here" : index < active ? "past" : "ahead"}
              inert={enhanced && index !== active}
              className={styles.scene}
            >
              <div className={styles.sceneInner}>{panels[id]}</div>
            </section>
          ))}
        </div>
        <nav ref={nav} className={styles.journeyNav} aria-label="Parcours de la boutique">
          <div className={styles.journeyDirections}>
            {previous && <a className={styles.roundButton} href={`#${previous.id}`} aria-label={`Revenir à l’étape ${previous.label}`}><ArrowLeft size={17} aria-hidden /></a>}
          </div>
          <ul>
            {STOPS.map(({ label, id }, index) => (
              <li key={id}><a href={`#${id}`} aria-current={enhanced && active === index ? "step" : undefined}>{label}</a></li>
            ))}
          </ul>
          <div className={styles.journeyDirections}>
            <a className={styles.roundButton} href={next ? `#${next.id}` : "#services"} aria-label={next ? `Avancer vers l’étape ${next.label}` : "Découvrir nos services"}>
              {next ? <ArrowRight size={17} aria-hidden /> : <ArrowDown size={17} aria-hidden />}
            </a>
          </div>
        </nav>
      </div>
    </div>
  );
}
