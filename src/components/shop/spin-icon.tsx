"use client";

import { useEffect, useRef } from "react";

/**
 * Icône qui fait un tour complet en 3D sur elle-même (≈ 1 s) :
 * une fois quand elle apparaît à l'écran, puis à chaque survol de son bloc.
 * Aucune rotation si l'utilisateur a demandé à réduire les animations.
 */
export function SpinIcon({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const spin = (wait = 0) => {
      el.style.setProperty("--spin-delay", `${wait}ms`);
      el.classList.remove("is-spinning");
      void el.offsetWidth; // relance l'animation
      el.classList.add("is-spinning");
    };
    const onEnd = () => el.classList.remove("is-spinning");
    el.addEventListener("animationend", onEnd);

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          spin(delay);
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);

    // Survol du bloc entier (icône + texte), souris uniquement.
    const host = el.parentElement;
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !el.classList.contains("is-spinning")) spin(0);
    };
    host?.addEventListener("pointerenter", onEnter);

    return () => {
      io.disconnect();
      el.removeEventListener("animationend", onEnd);
      host?.removeEventListener("pointerenter", onEnter);
    };
  }, [delay]);

  return (
    <span ref={ref} className={className ? `spin-icon ${className}` : "spin-icon"}>
      {children}
    </span>
  );
}
