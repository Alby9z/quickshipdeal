"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Anchor, Motion, Stage } from "./parcels";

/** Décor 3D derrière les textes. Chargé à la demande ; sans WebGL, l'image de chaque objet reste affichée. */
export function ParcelScene({ motion, stages }: { motion: RefObject<Motion>; stages: Stage[] }) {
  const host = useRef<HTMLDivElement>(null);
  const plan = JSON.stringify(stages);
  useEffect(() => {
    const el = host.current!;
    const flight = el.closest<HTMLElement>(".flight")!;
    const stage = el.closest<HTMLElement>(".flight-stage")!;
    const list = JSON.parse(plan) as Stage[];
    const first = list.findIndex((s) => s.icon);
    let scene: Awaited<ReturnType<typeof import("./parcels").parcels>> | undefined;
    let raf = 0,
      before = 0,
      t = 0,
      hovered = -1,
      alive = true,
      seen = false,
      asked = false;
    let anchors: Anchor[] = [];

    // Place de chaque objet, mesurée à plat (les transformations du parcours n'y changent rien).
    function measure() {
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      anchors = Array.from(flight.querySelectorAll<HTMLElement>(".flight-panel")).map((panel) => {
        const spot = panel.querySelector<HTMLElement>("[data-object]");
        if (!spot) return null;
        const was = panel.hidden;
        panel.hidden = false;
        let x = spot.offsetWidth / 2,
          y = spot.offsetHeight / 2;
        for (let n: HTMLElement | null = spot; n && n !== stage; n = n.offsetParent as HTMLElement | null) {
          x += n.offsetLeft;
          y += n.offsetTop;
        }
        const anchor = { x: (x / w) * 2 - 1, y: 1 - (y / h) * 2, w: spot.offsetWidth / w, h: spot.offsetHeight / h };
        panel.hidden = was;
        return anchor;
      });
      scene?.size();
    }
    function load() {
      if (asked) return;
      asked = true;
      import("./parcels")
        .then(({ parcels }) => parcels(el, list, () => alive))
        .then((made) => {
          if (!made) return;
          if (!alive) return made.dispose();
          scene = made;
          measure();
          flight.classList.add("in-3d");
        })
        .catch(() => {
          scene = undefined;
        });
    }
    function frame(now: number) {
      raf = 0;
      if (!alive || !seen || document.hidden) return;
      raf = requestAnimationFrame(frame);
      const gap = now - before;
      before = now;
      if (!flight.classList.contains("in-flight")) return;
      const m = motion.current;
      const show = first ? Math.min(1, Math.max(0, m.z * 2.4 - 0.2)) : 1;
      el.style.opacity = String(show);
      if (show > 0 || now > 2200) load();
      if (!scene || !show) return;
      const elapsed = Math.min(0.05, gap / 1000);
      t += elapsed;
      scene.pace(gap);
      scene.render(t, elapsed, m, anchors, getComputedStyle(stage).getPropertyValue("--tone") || "#cfeaff", hovered);
    }
    const wake = () => {
      if (!raf && alive && seen && !document.hidden) {
        before = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const io = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      wake();
    });
    io.observe(el);
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    const over = (e: Event) => {
      const spot = (e.target as HTMLElement).closest?.("[data-object], .chapter .air-cta");
      const panel = spot?.closest(".flight-panel");
      hovered = panel ? Array.from(flight.querySelectorAll(".flight-panel")).indexOf(panel) : -1;
    };
    flight.addEventListener("pointerover", over);
    const lost = (e: Event) => {
      e.preventDefault();
      scene = undefined;
      flight.classList.remove("in-3d");
    };
    el.addEventListener("webglcontextlost", lost, true);
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      flight.removeEventListener("pointerover", over);
      el.removeEventListener("webglcontextlost", lost, true);
      document.removeEventListener("visibilitychange", wake);
      scene?.dispose();
      flight.classList.remove("in-3d");
    };
  }, [motion, plan]);
  return <div ref={host} className="flight-orbit" aria-hidden />;
}
