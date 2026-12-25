import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("air-logo", dark && "air-inverse", className)} aria-label="QuickShipDeals — accueil">
      <svg
        viewBox="0 0 52 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M17 5h6l4 21h16M25 10h24l-5 10H26" />
        <path stroke="#ff7819" d="M5 10h11M2 16h15M9 22h9" />
        <circle cx="30" cy="33" r="2.9" fill="currentColor" stroke="none" />
        <circle cx="42" cy="33" r="2.9" fill="currentColor" stroke="none" />
      </svg>
      <span>
        QuickShip<b>Deals</b>
      </span>
    </Link>
  );
}
