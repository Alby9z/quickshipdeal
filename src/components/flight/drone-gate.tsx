"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Habillage des pages de connexion : le drone de l'accueil en 3D et une carte qui suit la souris. Le formulaire reste du HTML classique. */
export function DroneGate({ brand, children }: { brand: ReactNode; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!;
    const host = stage.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let drone: ReturnType<typeof import("./courier").courier> | undefined;
    let alive = true,
      raf = 0,
      before = 0,
      x = 0,
      y = 0,
      dx = 0,
      dy = 0,
      hurry = 0,
      t = 0;
    function frame(now: number) {
      raf = 0;
      if (!alive || document.hidden) return;
      const elapsed = Math.min(0.05, (now - before) / 1000);
      before = now;
      dx += (x - dx) * 0.07;
      dy += (y - dy) * 0.07;
      el.style.setProperty("--mx", dx.toFixed(3));
      el.style.setProperty("--my", dy.toFixed(3));
      t += elapsed * (now < hurry ? 2.4 : 1);
      drone?.render(t, dx, dy, 0);
      if (!still.matches) raf = requestAnimationFrame(frame);
    }
    const wake = () => {
      if (raf || !alive || document.hidden) return;
      before = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const pointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still.matches) return;
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // Le drone accélère pendant l'envoi du formulaire.
    const send = () => {
      hurry = performance.now() + 2600;
    };
    import("./courier")
      .then(({ courier }) => {
        if (!alive) return;
        drone = courier(host);
        host.classList.add("running");
        wake();
      })
      .catch(() => {
        /* Sans WebGL, l'image fixe du drone reste affichée. */
      });
    const ro = new ResizeObserver(wake);
    ro.observe(host);
    wake();
    window.addEventListener("pointermove", pointer);
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", wake);
    el.addEventListener("submit", send, true);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      drone?.dispose();
      host.classList.remove("running");
      window.removeEventListener("pointermove", pointer);
      document.removeEventListener("visibilitychange", wake);
      still.removeEventListener("change", wake);
      el.removeEventListener("submit", send, true);
    };
  }, []);
  return (
    <div ref={root} className="gate">
      <div className="gate-brand">{brand}</div>
      <div className="gate-show">
        <div ref={stage} className="gate-holo" aria-hidden />
        <p>Vos commandes, vos colis et vos factures, au même endroit.</p>
      </div>
      <main id="contenu" className="gate-main">
        <div className="gate-card">
          <div className="gate-sheet">{children}</div>
        </div>
      </main>
    </div>
  );
}
