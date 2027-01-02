"use client";

import { Children, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Mouse, Pause, Play, RotateCcw } from "lucide-react";
import type { Motion } from "./parcels";

const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const pad = (n: number) => String(n).padStart(2, "0");

// Étape quittée sur chaque page : le bouton « précédent » y ramène, même si la page est reconstruite entre-temps.
const left = new Map<string, number>();
let returning = false;
if (typeof window !== "undefined")
  window.addEventListener("popstate", () => {
    returning = true;
  });

// Real document scroll keeps touch momentum, scroll restoration and the footer.
// Each stop projects onto a plane in front of the visitor, with a reading zone at its centre.
export function DepthDeck({
  labels,
  children,
  catalog = false,
  hints,
  fly,
  motion,
  backdrop,
  tones,
  marks,
}: {
  labels: string[];
  children: ReactNode;
  catalog?: boolean;
  /** Texte du bouton de défilement qui mène à chaque étape. */
  hints?: string[];
  /** Permet à une étape (choix d'un rayon) d'emmener le visiteur à une autre. */
  fly?: RefObject<(index: number) => void>;
  /** Position partagée avec la scène 3D de la boutique. */
  motion?: RefObject<Motion>;
  backdrop?: ReactNode;
  /** Couleur de fond de chaque étape ; le décor passe de l'une à l'autre. */
  tones?: string[];
  /** Repère illustré d'une étape dans la barre de navigation. */
  marks?: ReactNode[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const move = useRef<(index: number) => void>(() => {});
  const [stop, setStop] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = labels.length - 1;
  const colors = tones?.join();

  useEffect(() => {
    const rail = root.current!;
    const stage = rail.querySelector<HTMLElement>(".flight-stage")!;
    const panels = Array.from(rail.querySelectorAll<HTMLElement>(".flight-panel"));
    const header = document.querySelector<HTMLElement>(".air-header");
    const sky = rail.querySelector<HTMLElement>(".flight-sky");
    const rings = Array.from(rail.querySelectorAll<HTMLElement>(".flight-ring"));
    const jet = rail.querySelector<HTMLElement>(".flight-drone");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-height: 490px), (max-width: 339px)");
    const shades = colors?.split(",").map(rgb);
    let active = false,
      tick = 0,
      step = 1,
      top = 0,
      position = 0,
      current = -1,
      enabled = true;
    let x = 0,
      y = 0,
      dx = 0,
      dy = 0,
      t = 0,
      previous = 0;
    let direction = 0,
      before = window.scrollY;
    let settle = 0,
      jumping = false,
      touching = false;
    let drone: ReturnType<typeof import("./courier").courier> | undefined;
    let drawn = -1;
    // Étape où le visiteur s'est posé : un geste, même appuyé, ne fait avancer que d'une étape.
    let rest = -1,
      wheeled = false;
    function frame(stamp: number) {
      tick = 0;
      if (!active) return;
      const elapsed = Math.min(48, stamp - previous);
      previous = stamp;
      dx += (x - dx) * 0.072;
      dy += (y - dy) * 0.072;
      const end = last * step;
      const offset = top - rail.getBoundingClientRect().top;
      const target = clamp(offset, end) / step;
      const difference = target - position;
      const was = position;
      position += Math.abs(difference) < 0.001 ? difference : difference * (1 - Math.exp(-elapsed * 0.024));
      if (motion) {
        motion.current.speed += (position - was) * 1.6;
        motion.current.x = dx;
        motion.current.y = dy;
      }
      const nearest = Math.round(position);
      if (current !== nearest) {
        current = nearest;
        setStop(current);
        panels.forEach((p, i) => {
          p.inert = i !== current;
        });
      }
      const distance = position - current;
      const f = clamp((Math.abs(distance) - 0.12) / 0.76);
      const z = current + Math.sign(distance) * f;
      if (motion) motion.current.z = z;
      if (drawn !== z) {
        drawn = z;
        if (shades) {
          const a = shades[Math.floor(z)]!,
            b = shades[Math.min(last, Math.floor(z) + 1)]!;
          stage.style.setProperty("--tone", `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * (z % 1))).join(",")})`);
        }
        rings.forEach((ring, i) => {
          const phase = z % 1;
          ring.style.opacity = String(Math.sin(phase * Math.PI) ** 2 * (i ? 0.68 : 0.86));
          ring.style.transform = `translateZ(${(phase * 2.45 - 1.48 - i * 0.38) * 1000}px) rotate(${phase * 25}deg)`;
        });
        panels.forEach((p, i) => {
          const d = z - i;
          if (Math.abs(d) >= 1) {
            if (!p.hidden) p.hidden = true;
            return;
          }
          p.hidden = false;
          const alpha = d >= 0 ? clamp(1 - d * 1.53) : clamp(1 + d * 1.27);
          p.style.opacity = String(alpha);
          p.style.transform = `translate3d(0,0,${d * (d > 0 ? 965 : 1810)}px) rotateY(${d * 3}deg)`;
          p.style.zIndex = String(last - i);
          p.style.setProperty("--d", d.toFixed(4));
        });
        if (sky) {
          sky.style.transform = `scale(${1 + z * 0.044})`;
          sky.style.setProperty("--veil", String(clamp(z * 1.5)));
        }
      }
      const flying = drone && z < 0.87 && offset < step && offset > -stage.clientHeight && !document.hidden;
      if (flying) {
        t += elapsed / 1000;
        drone?.render(t, dx, dy, z);
      }
      const looking = motion && Math.abs(x - dx) + Math.abs(y - dy) > 0.004;
      if (flying || looking || Math.abs(difference) > 0.001) request();
    }
    function request() {
      if (active && !tick) tick = requestAnimationFrame(frame);
    }
    function go(index: number) {
      if (!active) {
        panels[clamp(index, last)]?.scrollIntoView({ behavior: reduce.matches ? "instant" : "smooth" });
        return;
      }
      const start = window.scrollY + rail.getBoundingClientRect().top - top;
      jumping = true;
      window.scrollTo({ top: start + clamp(index, last) * step, behavior: "smooth" });
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        jumping = false;
      }, 1000);
    }
    // Bouton, carte ou clavier : la destination demandée devient l'étape de repos.
    const travel = (index: number) => {
      wheeled = false;
      rest = clamp(index, last);
      go(index);
    };
    move.current = travel;
    if (fly) fly.current = travel;
    function scrolled() {
      if (!active) return;
      direction = Math.sign(window.scrollY - before) || direction;
      before = window.scrollY;
      request();
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        const raw = (top - rail.getBoundingClientRect().top) / step;
        if (!touching && !jumping && raw > 0 && raw < last && Math.abs(raw - Math.round(raw)) > 0.018) {
          const from = raw - Math.floor(raw);
          const dest =
            from < 0.063
              ? Math.floor(raw)
              : from > 0.937
                ? Math.ceil(raw)
                : direction > 0
                  ? Math.ceil(raw)
                  : Math.floor(raw);
          go(motion && wheeled && dest > rest + 1 && raw < rest + 2 ? rest + 1 : dest);
        } else {
          jumping = false;
          const here = Math.round(raw);
          if (motion && wheeled && !touching && here > rest + 1 && raw < rest + 2.05 && here <= last) go(rest + 1);
          else {
            rest = here;
            wheeled = false;
          }
        }
      }, 175);
    }
    function key(e: KeyboardEvent) {
      returning = false;
      if (!active || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (
        (e.target as HTMLElement)?.closest(
          "input,textarea,select,summary,[contenteditable=true],[role=dialog],.flight-shelf,header,footer",
        )
      )
        return;
      const offset = top - rail.getBoundingClientRect().top;
      const inner = (e.target as HTMLElement)?.closest(".flight-inner");
      if (inner && inner.scrollHeight > inner.clientHeight) return;
      if (offset < -42 || offset > last * step + 1) return;
      const delta = ["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)
        ? 1
        : ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)
          ? -1
          : 0;
      if (!delta || current + delta < 0 || current + delta > last) return;
      e.preventDefault();
      travel(current + delta);
    }
    function layout() {
      top =
        (header?.offsetHeight ?? 0) +
        (catalog ? 12 : (document.querySelector<HTMLElement>(".air-news")?.offsetHeight ?? 0));
      rail.style.setProperty("--flight-top", top + "px");
      const was = active;
      active = !paused && !reduce.matches && !small.matches && last > 0;
      rail.classList.toggle("in-flight", active);
      if (!active) {
        drawn = -1;
        current = -1;
        panels.forEach((p) => {
          p.inert = false;
          p.hidden = false;
          p.removeAttribute("style");
        });
        sky?.removeAttribute("style");
        return;
      }
      step = Math.round(Math.max(320, stage.offsetHeight * 0.76));
      rail.style.setProperty("--run", step * last + "px");
      if (!was) {
        position = clamp((top - rail.getBoundingClientRect().top) / step, last);
        current = -1;
        rest = Math.round(position);
        const back = returning && motion ? left.get(window.location.pathname) : undefined;
        if (back !== undefined)
          for (const delay of [0, 80, 260])
            window.setTimeout(() => {
              if (!enabled || !active || !returning) return;
              rest = clamp(back, last);
              jumping = true;
              window.scrollTo({ top: window.scrollY + rail.getBoundingClientRect().top - top + rest * step, behavior: "instant" });
            }, delay);
      }
      request();
    }
    const pointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      if (motion) request();
    };
    const leave = () => {
      returning = false;
      if (motion && active) left.set(window.location.pathname, current);
    };
    const contact = () => {
      returning = false;
      touching = true;
      jumping = false;
    };
    const release = () => {
      wheeled = true;
      touching = false;
      scrolled();
    };
    const manual = () => {
      returning = false;
      jumping = false;
      wheeled = true;
    };
    layout();
    const ro = new ResizeObserver(layout);
    if (header) ro.observe(header);
    ro.observe(stage);
    if (active && jet) {
      import("./courier")
        .then(({ courier }) => {
          if (!enabled || !active) return;
          try {
            drone = courier(jet);
            drone.render(0, 0, 0, 0);
            jet.classList.add("running");
            request();
          } catch {
            drone?.dispose();
            drone = undefined;
          }
        })
        .catch(() => {
          /* The static poster is always available without WebGL. */
        });
    }
    reduce.addEventListener("change", layout);
    small.addEventListener("change", layout);
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("resize", layout);
    window.addEventListener("pointermove", pointer);
    window.addEventListener("touchstart", contact, { passive: true });
    window.addEventListener("touchend", release);
    window.addEventListener("touchcancel", release);
    window.addEventListener("wheel", manual, { passive: true });
    window.addEventListener("keydown", key);
    window.addEventListener("click", leave, true);
    document.addEventListener("visibilitychange", request);
    return () => {
      enabled = false;
      cancelAnimationFrame(tick);
      clearTimeout(settle);
      ro.disconnect();
      drone?.dispose();
      jet?.classList.remove("running");
      reduce.removeEventListener("change", layout);
      small.removeEventListener("change", layout);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("resize", layout);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("touchstart", contact);
      window.removeEventListener("touchend", release);
      window.removeEventListener("touchcancel", release);
      window.removeEventListener("wheel", manual);
      window.removeEventListener("keydown", key);
      window.removeEventListener("click", leave, true);
      document.removeEventListener("visibilitychange", request);
    };
  }, [last, catalog, paused, fly, motion, colors]);

  return (
    <div ref={root} className={`flight ${catalog ? "flight-results" : "flight-home"}${paused ? " paused" : ""}${marks ? " has-marks" : ""}`}>
      <div className="flight-stage" style={tones && ({ "--tone": tones[0] } as CSSProperties)}>
        {!catalog && <div className="flight-sky" aria-hidden />}
        {backdrop}
        <div className="flight-space">
          {!catalog && !backdrop && (
            <>
              <div className="flight-ring" aria-hidden />
              <div className="flight-ring" aria-hidden />
            </>
          )}
          {Children.toArray(children).map((child, i) => (
            <section key={i} aria-label={labels[i]} className="flight-panel">
              {child}
            </section>
          ))}
        </div>
        <div className="flight-nav">
          <div className="flight-index">
            <span aria-live="polite" aria-atomic="true">
              <b>{pad(stop + 1)}</b> / {pad(last + 1)}
              <span className="sr-only"> {labels[stop]}</span>
            </span>
            <div className="flight-track">
              {labels.map((label, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => move.current(i)}
                  title={label}
                  aria-current={stop === i ? "step" : undefined}
                  aria-label={label}
                  className={marks?.[i] ? "flight-mark" : undefined}
                >
                  {marks?.[i]}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="flight-guide" onClick={() => move.current(stop === last ? 0 : stop + 1)}>
            {stop === last ? <RotateCcw size={17} /> : <Mouse size={18} />}
            {stop === last ? "Revenir au début" : catalog ? "Produits suivants" : (hints?.[stop + 1] ?? "Défilez pour explorer")}
            {stop !== last && <ArrowDown size={15} />}
          </button>
          <div className="flight-actions">
            <button type="button" title="Afficher à plat" aria-label="Afficher à plat" onClick={() => setPaused(true)}>
              <Pause size={15} />
            </button>
            <button type="button" disabled={!stop} aria-label="Étape précédente" onClick={() => move.current(stop - 1)}>
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              aria-label={stop === last ? "Revenir au début" : "Étape suivante"}
              onClick={() => move.current(stop === last ? 0 : stop + 1)}
            >
              {stop === last ? <RotateCcw size={19} /> : <ArrowRight size={20} />}
            </button>
          </div>
        </div>
        {paused && (
          <button
            className="flight-restart"
            type="button"
            onClick={() => {
              setPaused(false);
              root.current?.scrollIntoView();
            }}
          >
            <Play size={16} /> Réactiver la 3D
          </button>
        )}
      </div>
    </div>
  );
}

export function Shelf({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState(1);
  useEffect(() => {
    const r = row.current!;
    const check = () => setEdge((r.scrollLeft < 2 ? 1 : 0) + (r.scrollWidth - r.clientWidth - r.scrollLeft < 2 ? 2 : 0));
    const ro = new ResizeObserver(check);
    ro.observe(r);
    r.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      r.removeEventListener("scroll", check);
    };
  }, []);
  const shift = (d: number) =>
    row.current?.scrollBy({
      left: d * row.current.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  return (
    <div className="flight-shelf">
      <div ref={row} className="flight-strip">
        {children}
      </div>
      {edge !== 3 && (
        <div className="flight-arrows">
          <button aria-label="Produits précédents" disabled={!!(edge & 1)} type="button" onClick={() => shift(-1)}>
            <ArrowLeft size={18} />
          </button>
          <button aria-label="Produits suivants" disabled={!!(edge & 2)} type="button" onClick={() => shift(1)}>
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
