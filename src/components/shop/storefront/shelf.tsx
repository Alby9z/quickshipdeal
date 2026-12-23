"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./storefront.module.css";

export function Shelf({ children, label, compact = false }: { children: ReactNode; label: string; compact?: boolean }) {
  const id = useId();
  const shelf = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const list = shelf.current!;
    const update = () => setEdges({ start: list.scrollLeft <= 1, end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1 });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [children]);

  function move(direction: number) {
    const list = shelf.current!;
    const width = list.firstElementChild?.getBoundingClientRect().width ?? list.clientWidth;
    list.scrollBy({ left: Math.max(width, list.clientWidth - width / 2) * direction, behavior: "auto" });
  }

  return (
    <div className={styles.shelf} data-compact={compact ? "" : undefined}>
      <ul ref={shelf} id={id} aria-label={label} className={styles.shelfList}>{children}</ul>
      {(!edges.start || !edges.end) && (
        <div className={styles.shelfControls}>
          <button type="button" className={styles.roundButton} disabled={edges.start} aria-controls={id} aria-label={`${label} précédents`} onClick={() => move(-1)}><ChevronLeft size={17} aria-hidden /></button>
          <button type="button" className={styles.roundButton} disabled={edges.end} aria-controls={id} aria-label={`${label} suivants`} onClick={() => move(1)}><ChevronRight size={17} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
