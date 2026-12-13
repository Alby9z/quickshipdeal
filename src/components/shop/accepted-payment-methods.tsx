import Image from "next/image";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaymentMethodKey } from "@/modules/payments/accepted-methods";

type Logo = { key: string; label: string; src?: string };

/** Logos affichés pour chaque moyen de paiement actif dans Stripe (la carte couvre Visa, Mastercard et CB). */
export function logosFor(methods: PaymentMethodKey[]): Logo[] {
  const logos: Logo[] = [];
  if (methods.includes("card")) {
    logos.push({ key: "visa", label: "Visa", src: "/icons/paiement/visa.svg" });
    logos.push({ key: "mastercard", label: "Mastercard", src: "/icons/paiement/mastercard.svg" });
    logos.push({ key: "cb", label: "Carte Bancaire (CB)" });
  }
  if (methods.includes("apple_pay")) logos.push({ key: "apple_pay", label: "Apple Pay", src: "/icons/paiement/apple-pay.svg" });
  if (methods.includes("google_pay")) logos.push({ key: "google_pay", label: "Google Pay", src: "/icons/paiement/google-pay.svg" });
  if (methods.includes("paypal")) logos.push({ key: "paypal", label: "PayPal", src: "/icons/paiement/paypal.svg" });
  return logos;
}

/**
 * Bandeau « moyens de paiement acceptés » : uniquement ceux réellement actifs dans Stripe Checkout
 * (voir modules/payments/accepted-methods.ts). Rien n'est affiché si la liste est vide.
 */
export function AcceptedPaymentMethods({ methods, className, compact = false }: { methods: PaymentMethodKey[]; className?: string; compact?: boolean }) {
  const logos = logosFor(methods);
  if (logos.length === 0) return null;
  const wallets = methods.filter((m) => m === "apple_pay" || m === "google_pay").length > 0;
  return (
    <div className={cn("rounded-xl border border-line bg-white", compact ? "p-3" : "p-4", className)} data-testid="accepted-payment-methods">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-night-900">
        <Lock className="size-3.5 text-orange-500" aria-hidden /> Paiement sécurisé
      </p>
      <ul className="mt-2.5 flex flex-wrap items-center gap-2" aria-label="Moyens de paiement acceptés">
        {logos.map((l) => (
          <li key={l.key} title={l.label} className="flex h-8 w-12 items-center justify-center overflow-hidden rounded-md border border-line bg-white">
            {l.src ? (
              <Image src={l.src} alt={l.label} width={48} height={30} unoptimized className={cn("h-full w-full", l.key === "apple_pay" || l.key === "google_pay" ? "object-contain p-1" : "object-cover")} />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-night-900 text-[11px] font-extrabold tracking-wide text-white" aria-label={l.label}>CB</span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Paiement traité par Stripe, vos données bancaires ne transitent pas par notre site.{wallets ? " Apple Pay et Google Pay s'affichent si votre appareil les prend en charge." : ""}
      </p>
    </div>
  );
}
