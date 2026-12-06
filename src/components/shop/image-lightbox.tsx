"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import type { GalleryImage } from "@/modules/catalog/product-options";
import { cn } from "@/lib/utils";

const MAX_ZOOM = 4;
const ZOOM_STEP = 2.5;

/**
 * Visionneuse plein écran : image entière sans déformation (object-contain), navigation précédente/suivante
 * (flèches, clavier, glissement tactile), zoom (double-clic / double-tap, pincement, molette, boutons) avec
 * déplacement de l'image zoomée, fermeture par la croix, la touche Échap ou un clic à l'extérieur de l'image.
 */
/** Le point est-il sur la partie visible de l'image (object-contain laisse des bandes vides autour) ? */
function isOnImage(root: HTMLElement | null, x: number, y: number) {
  const el = root?.querySelector<HTMLImageElement>("img[data-lightbox-image]");
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const nw = el.naturalWidth || r.width;
  const nh = el.naturalHeight || r.height;
  const scale = Math.min(r.width / nw, r.height / nh);
  const w = nw * scale;
  const h = nh * scale;
  const left = r.left + (r.width - w) / 2;
  const top = r.top + (r.height - h) / 2;
  return x >= left && x <= left + w && y >= top && y <= top + h;
}

export function ImageLightbox({ images, index, onIndexChange, onClose }: { images: GalleryImage[]; index: number; onIndexChange: (i: number) => void; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; panX: number; panY: number; dist: number; zoom: number; moved: boolean; lastTap: number }>({ startX: 0, startY: 0, panX: 0, panY: 0, dist: 0, zoom: 1, moved: false, lastTap: 0 });
  const count = images.length;
  const img = images[index];

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);
  const go = useCallback(
    (delta: number) => {
      if (count < 2) return;
      resetZoom();
      onIndexChange((index + delta + count) % count);
    },
    [count, index, onIndexChange, resetZoom],
  );

  // Clavier, verrouillage du défilement, focus.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab" && dialogRef.current) {
        // Focus maintenu dans la visionneuse.
        const items = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  const clampPan = (x: number, y: number, z: number) => {
    const el = dialogRef.current;
    const w = el?.clientWidth ?? 1000;
    const h = el?.clientHeight ?? 800;
    const mx = ((z - 1) * w) / 2;
    const my = ((z - 1) * h) / 2;
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  const zoomAt = (target: number, clientX?: number, clientY?: number) => {
    const z = Math.max(1, Math.min(MAX_ZOOM, target));
    if (z === 1) return resetZoom();
    const el = dialogRef.current;
    if (clientX != null && clientY != null && el) {
      const r = el.getBoundingClientRect();
      const cx = clientX - r.left - r.width / 2;
      const cy = clientY - r.top - r.height / 2;
      // Le point visé reste sous le curseur / le doigt.
      const ratio = z / zoom;
      setPan((p) => clampPan(cx - (cx - p.x) * ratio, cy - (cy - p.y) * ratio, z));
    } else setPan((p) => clampPan(p.x, p.y, z));
    setZoom(z);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      g.dist = Math.hypot(a.x - b.x, a.y - b.y);
      g.zoom = zoom;
    } else {
      g.startX = e.clientX;
      g.startY = e.clientY;
      g.panX = pan.x;
      g.panY = pan.y;
      g.moved = false;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.dist > 0) zoomAt(g.zoom * (d / g.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) g.moved = true;
    if (zoom > 1) setPan(clampPan(g.panX + dx, g.panY + dy, zoom));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasPinch = pointers.current.size === 2;
    pointers.current.delete(e.pointerId);
    if (wasPinch) return;
    const g = gesture.current;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    // Glissement horizontal sans zoom : photo précédente / suivante.
    if (zoom === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (g.moved) return;
    const now = Date.now();
    const onImage = isOnImage(dialogRef.current, e.clientX, e.clientY);
    if (now - g.lastTap < 300) {
      g.lastTap = 0;
      if (zoom > 1) resetZoom();
      else zoomAt(ZOOM_STEP, e.clientX, e.clientY);
    } else {
      g.lastTap = now;
      // Simple clic hors de l'image (sans zoom) : fermeture.
      if (!onImage && zoom === 1) onClose();
    }
  };

  if (!img) return null;
  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Photo ${index + 1} sur ${count} : ${img.alt}`} className="fixed inset-0 z-[100] flex flex-col bg-night-900/95 text-white" data-testid="lightbox">
      <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-sm font-medium tabular-nums" aria-live="polite">{index + 1} / {count}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => (zoom > 1 ? resetZoom() : zoomAt(ZOOM_STEP))} className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label={zoom > 1 ? "Dézoomer" : "Zoomer"}>
            {zoom > 1 ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
          </button>
          <button ref={closeRef} type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Fermer la visionneuse">
            <X className="size-6" />
          </button>
        </div>
      </div>

      <div
        className={cn("relative flex-1 touch-none select-none overflow-hidden", zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onWheel={(e) => zoomAt(zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY)}
        data-testid="lightbox-stage"
      >
        <div className="absolute inset-0 transition-transform duration-150 ease-out will-change-transform" style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}>
          <div className="absolute inset-x-2 inset-y-0 sm:inset-x-20">
            <Image key={img.url} data-lightbox-image src={img.url} unoptimized={!isAllowedImageUrl(img.url)} alt={img.alt} fill sizes="100vw" quality={90} className="pointer-events-auto object-contain" draggable={false} priority />
          </div>
        </div>
        {count > 1 && (
          <>
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/25 sm:grid" aria-label="Photo précédente"><ChevronLeft className="size-7" /></button>
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => go(1)} className="absolute right-2 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/25 sm:grid" aria-label="Photo suivante"><ChevronRight className="size-7" /></button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="relative z-10 flex items-center gap-2 px-3 py-3">
          <button type="button" onClick={() => go(-1)} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 sm:hidden" aria-label="Photo précédente"><ChevronLeft className="size-6" /></button>
          <ul className="flex flex-1 justify-start gap-2 overflow-x-auto sm:justify-center" aria-label="Miniatures">
            {images.map((im, i) => (
              <li key={im.url} className="shrink-0">
                <button type="button" onClick={() => { resetZoom(); onIndexChange(i); }} aria-label={`Afficher la photo ${i + 1}`} aria-current={i === index ? "true" : undefined} className={cn("relative block size-14 overflow-hidden rounded-lg border-2 bg-white transition", i === index ? "border-orange-500" : "border-transparent opacity-60 hover:opacity-100")}>
                  <Image src={im.url} unoptimized={!isAllowedImageUrl(im.url)} alt="" fill sizes="56px" className="object-contain" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => go(1)} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 sm:hidden" aria-label="Photo suivante"><ChevronRight className="size-6" /></button>
        </div>
      )}
    </div>
  );
}
