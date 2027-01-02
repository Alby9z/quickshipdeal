"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { objectImage } from "./palette";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const EASE = "cubic-bezier(.3,.7,.2,1)";

/**
 * Entrée dans un rayon : l'objet cliqué vole vers le visiteur, sa couleur remplit l'écran,
 * puis il se pose à sa place dans la page du rayon. Le lien reste un lien normal sans JavaScript.
 */
export function Passage() {
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const path = usePathname();
  const arrived = useRef<(() => void) | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    document.querySelectorAll(".opening").forEach((x) => x.classList.remove("opening"));
    arrived.current?.();
    arrived.current = null;
  }, [path]);

  const go = useCallback(
    async (link: HTMLAnchorElement) => {
      const el = root.current!;
      const [flood, , object, title] = Array.from(el.children) as [HTMLElement, HTMLElement, HTMLImageElement, HTMLElement];
      const spot = link.closest(".flight-panel")?.querySelector<HTMLElement>("[data-object]") ?? link;
      const from = spot.getBoundingClientRect();
      const cx = innerWidth / 2,
        cy = innerHeight * 0.46;
      const big = Math.min(innerWidth * 0.62, innerHeight * 0.56);
      const x = from.left + from.width / 2,
        y = from.top + from.height / 2;
      const start = Math.max(60, Math.min(from.width, from.height, big)) / big;
      object.src = objectImage(link.dataset.dive!);
      object.style.width = object.style.height = `${big}px`;
      title.textContent = link.dataset.name ?? "";
      el.style.setProperty("--tone", link.dataset.tone!);
      el.hidden = false;
      document.documentElement.classList.add("diving");
      const at = (px: number, py: number, scale: number, turn: number) =>
        `translate(${px - big / 2}px,${py - big / 2}px) perspective(900px) rotateY(${turn}deg) scale(${scale})`;
      const running: Animation[] = [];
      const play = (n: Element, frames: Keyframe[], duration: number, more: KeyframeAnimationOptions = {}) => {
        const a = n.animate(frames, { duration, easing: EASE, fill: "both", ...more });
        running.push(a);
        return a.finished.catch(() => {});
      };
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const landing = new Promise<void>((done) => (arrived.current = done));
      const covered = Promise.all([
        play(flood, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far}px at ${x}px ${y}px)` }], 620, { easing: "cubic-bezier(.6,0,.3,1)" }),
        play(object, [{ transform: at(x, y, start, 0) }, { transform: at(cx, cy, 1, 360) }], 780),
        play(title, [{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "none" }], 460, { delay: 260 }),
      ]);
      router.push(link.pathname + link.search);
      await covered;
      // La page peut demander un instant : l'objet flotte en attendant.
      const float = object.animate([{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], { duration: 1500, iterations: Infinity });
      await Promise.race([landing, wait(20000)]);
      let target: HTMLElement | null = null;
      for (let i = 0; i < 20 && !target; i++) {
        await wait(40);
        target = document.querySelector<HTMLElement>(".flight-panel:not([inert]) [data-object]");
      }
      float.cancel();
      const to = target?.getBoundingClientRect();
      await Promise.all([
        play(flood, [{ opacity: 1 }, { opacity: 0 }], 520, { delay: 90 }),
        play(title, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-30px)" }], 240),
        to && to.width
          ? play(object, [{ transform: at(cx, cy, 1, 360), opacity: 1 }, { opacity: 1, offset: 0.78 }, { transform: at(to.left + to.width / 2, to.top + to.height * 0.33, (Math.min(to.width, to.height) * 0.68) / big, 360), opacity: 0 }], 640)
          : play(object, [{ opacity: 1 }, { transform: at(cx, cy, 1.9, 360), opacity: 0 }], 420),
      ]);
      el.hidden = true;
      running.forEach((a) => a.cancel());
      document.documentElement.classList.remove("diving");
    },
    [router],
  );

  // Fiche produit : la carte montre tout de suite que le clic est pris en compte.
  useEffect(() => {
    const open = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const card = (e.target as HTMLElement).closest?.('a[href^="/produit/"]')?.closest(".air-product");
      if (!card) return;
      card.classList.add("opening");
      window.setTimeout(() => card.classList.remove("opening"), 15000);
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, []);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.<HTMLAnchorElement>("a[data-dive]");
      if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || link.pathname === location.pathname) return;
      // Empêche la navigation immédiate de <Link> : c'est le passage qui change de page.
      e.preventDefault();
      e.stopPropagation();
      if (busy.current) return;
      busy.current = true;
      void go(link).finally(() => {
        busy.current = false;
      });
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [go]);

  return (
    <div ref={root} className="passage" hidden aria-hidden>
      <div className="passage-flood" />
      <div className="passage-rings">
        <i />
        <i />
        <i />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- source changée à chaque passage */}
      <img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" />
      <p />
    </div>
  );
}
