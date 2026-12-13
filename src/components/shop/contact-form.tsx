"use client";

import Link from "next/link";
import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState, useState } from "react";
import { contactAction } from "@/actions/public";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { CONTACT_CATEGORIES, type ContactCategory } from "@/modules/support/categories";

const GROUPS = [...new Set(CONTACT_CATEGORIES.map((c) => c.group))];

export function ContactForm({ defaultCategory = "order" }: { defaultCategory?: ContactCategory }) {
  const [state, action, pending] = useActionState(contactAction, null);
  const [category, setCategory] = useState<ContactCategory>(defaultCategory);
  const current = CONTACT_CATEGORIES.find((c) => c.value === category) ?? CONTACT_CATEGORIES[0];
  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <Alert tone="success" title="Message bien reçu">{state.message}</Alert>
        <p className="mt-4 text-sm text-muted">Un accusé de réception vient de vous être envoyé par e-mail avec cette référence. Si vous avez un compte, retrouvez l&apos;échange dans <Link href="/compte/support" className="font-semibold text-electric-500 underline">Mon compte → Support</Link>.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-5 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
      <div className="sm:col-span-2">
        <h2 className="text-xl font-extrabold text-night-900">Écrire au service client</h2>
        <p className="mt-1 text-sm text-muted">Les champs marqués d&apos;un astérisque sont obligatoires.</p>
      </div>

      <Field label="Motif de votre demande *" htmlFor="c-cat" className="sm:col-span-2">
        <Select id="c-cat" name="category" value={category} onChange={(e) => setCategory(e.target.value as ContactCategory)}>
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {CONTACT_CATEGORIES.filter((c) => c.group === g).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </optgroup>
          ))}
        </Select>
        {current.hint && <p className="mt-2 rounded-xl bg-surface px-3.5 py-2.5 text-xs text-night-900/80">{current.hint}</p>}
      </Field>

      <Field label="Nom et prénom *" htmlFor="c-name" error={fe.name?.[0]}><Input id="c-name" name="name" required autoComplete="name" /></Field>
      <Field label="Adresse e-mail *" htmlFor="c-email" error={fe.email?.[0]} hint="Celle utilisée pour votre commande, si vous en avez une."><Input id="c-email" name="email" type="email" required autoComplete="email" /></Field>

      <Field
        label={current.needsOrder ? "N° de commande (recommandé)" : "N° de commande (facultatif)"}
        htmlFor="c-order"
        hint="Il figure dans l'e-mail de confirmation de commande."
      >
        <Input id="c-order" name="orderNumber" placeholder="QSD-2026-000001" autoComplete="off" />
      </Field>
      <Field label="Sujet *" htmlFor="c-sub" error={fe.subject?.[0]}><Input id="c-sub" name="subject" required minLength={3} maxLength={150} /></Field>

      <Field label="Votre message *" htmlFor="c-msg" error={fe.message?.[0]} hint="10 caractères minimum. Plus votre message est précis, plus notre réponse sera rapide." className="sm:col-span-2">
        <Textarea id="c-msg" name="message" rows={7} required minLength={10} maxLength={5000} />
      </Field>

      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <p className="text-xs text-muted sm:col-span-2">
        Vos données servent uniquement à traiter votre demande. En savoir plus : <Link href="/confidentialite" className="underline hover:text-night-900">politique de confidentialité</Link>.
      </p>
      {state && !state.ok && <Alert tone="error" className="sm:col-span-2">{state.error}</Alert>}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Envoi en cours…" : "Envoyer ma demande"}</Button>
        <span className="text-xs text-muted">Vous recevez une référence de suivi par e-mail.</span>
      </div>
    </form>
  );
}
