"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import type { ActionResult } from "@/lib/errors";
import { Button } from "@/components/ui/button";

/** Bouton d'action à jeton (confirmation, désinscription, préférences) avec retour accessible. */
export function TokenActionForm({ action, token, submit, children, variant = "primary" }: { action: (s: unknown, f: FormData) => Promise<ActionResult>; token: string; submit: string; children?: React.ReactNode; variant?: "primary" | "outline" | "night" }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{state.message}</p>;
  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-4">
      <input type="hidden" name="t" value={token} />
      {children}
      <Button type="submit" variant={variant} disabled={pending}>{pending ? "…" : submit}</Button>
      {state && !state.ok && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
