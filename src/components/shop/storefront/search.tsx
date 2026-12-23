import { Search } from "lucide-react";
import styles from "./storefront.module.css";

export function ShopSearch({ id, initial }: { id: string; initial?: string }) {
  return (
    <form action="/recherche" role="search" aria-label="Rechercher dans la boutique" className={styles.search}>
      <label htmlFor={id} className="sr-only">Rechercher un produit, une référence</label>
      <div>
        <Search size={20} aria-hidden />
        <input id={id} name="q" type="search" maxLength={100} defaultValue={initial} placeholder="Un produit, une référence…" />
      </div>
      <button type="submit">Rechercher</button>
    </form>
  );
}
