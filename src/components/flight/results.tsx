"use client";

import { Children, useSyncExternalStore, type ReactNode } from "react";
import { DepthDeck } from "./deck";

function listen(changed: () => void) {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
}

function columns() {
  return window.innerWidth >= 1280 ? 4 : window.innerWidth >= 768 ? 3 : 2;
}

export function Results({ children }: { children: ReactNode }) {
  const perRow = useSyncExternalStore(listen, columns, () => 0);
  const items = Children.toArray(children);
  if (!perRow || items.length <= perRow) return <div className="air-group">{items}</div>;
  const rows = Array.from({ length: Math.ceil(items.length / perRow) }, (_, i) =>
    items.slice(i * perRow, (i + 1) * perRow),
  );
  return (
    <DepthDeck
      key={perRow}
      catalog
      labels={rows.map((row, i) => `Produits ${i * perRow + 1} à ${i * perRow + row.length}`)}
    >
      {rows.map((row, i) => (
        <div className="air-group" key={i}>
          {row}
        </div>
      ))}
    </DepthDeck>
  );
}
