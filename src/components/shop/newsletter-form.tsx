"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { subscribeNewsletterAction } from "@/actions/public";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Formulaire d'inscription : consentement explicite (case non pré-cochée), double opt-in, lien vers les informations RGPD. */
export function NewsletterForm({ dark = false, source = "footer", compact = false }: { dark?: boolean; source?: "footer" | "accueil" | "boutique" | "page"; compact?: boolean }) {
  const [state, action, pending] = useActionState(subscribeNewsletterAction, null);
  const id = `newsletter-${source}`;
  const router = useRouter();
  // Après une inscription acceptée : page dédiée « vérifiez votre boîte de réception ».
  useEffect(() => {
    if (state?.ok) router.push("/newsletter/merci");
  }, [state, router]);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-2" data-newsletter-source={source}>
      <input type="hidden" name="source" value={source} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {!compact && <label htmlFor={`${id}-email`} className={cn("text-sm font-semibold", dark ? "text-white" : "text-night-900")}>Newsletter</label>}
      <div className="flex gap-2">
        <input id={`${id}-email`} name="email" type="email" required autoComplete="email" placeholder="votre@email.fr" aria-label="E-mail pour la newsletter" className={cn("h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-4", dark ? "border-white/15 bg-white/5 text-white placeholder:text-white/40 focus:ring-orange-500/30" : "border-line bg-white focus:ring-electric-500/15")} />
        <Button type="submit" disabled={pending}>{pending ? "…" : "S'inscrire"}</Button>
      </div>
      <label className={cn("flex items-start gap-2 text-xs", dark ? "text-white/60" : "text-muted")}>
        <input type="checkbox" name="consent" required className="mt-0.5 accent-orange-500" />
        <span>J&apos;accepte de recevoir les offres et nouveautés de QuickShipDeals par e-mail. Désinscription possible à tout moment. <Link href="/newsletter" className="underline underline-offset-2">En savoir plus</Link></span>
      </label>
      {state && <p className={cn("text-xs", state.ok ? (dark ? "text-emerald-300" : "text-emerald-700") : "text-red-500")} role="status">{state.ok ? state.message : state.error}</p>}
    </form>
  );
}
