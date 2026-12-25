import { SEED_CATEGORIES } from "../../../prisma/seed-data/categories";
import { universeVisual } from "@/modules/catalog/universe-visuals";
const icons = ["paw", "tent", "lamp", "baby", "laptop", "sparkles", "shirt", "briefcase", "hammer"];
export function UniverseSymbol({ slug }: { slug: string }) {
  const section = SEED_CATEGORIES.find((c) => c.children.some((item) => item.slug === slug));
  const pos = icons.indexOf(universeVisual(section?.slug ?? slug).icon);
  return (
    <span
      aria-hidden
      className="air-symbol"
      style={{ backgroundPosition: `${(pos % 3) * 50}% ${Math.floor(pos / 3) * 50}%` }}
    />
  );
}
