
"use client";

import { useState, useActionState } from "react";
import { submitWithoutReset } from "@/lib/form-submit";
import { contactAction } from "@/actions/contactAction";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";

const GROUPS = [
  {
    label: "Commandes",
    requests: [
      ["order_question", "Question sur ma commande"],
      ["order_confirmation", "Confirmation de commande"],
      ["order_change", "Modifier ma commande"],
      ["order_cancel", "Annuler ma commande"],
    ],
  },
  {
    label: "Livraison et suivi",
    requests: [
      ["tracking", "Suivre mon colis"],
      ["delivery_delay", "Retard de livraison"],
      ["not_received", "Colis non reçu"],
      ["address_change", "Modifier mon adresse de livraison"],
    ],
  },
  {
    label: "Retours et remboursements",
    requests: [
      ["return", "Effectuer un retour"],
      ["exchange", "Demander un échange"],
      ["refund", "Demander un remboursement"],
      ["damaged", "Article reçu endommagé"],
      ["missing_item", "Article manquant dans mon colis"],
    ],
  },
  {
    label: "Produits et paiement",
    requests: [
      ["product_question", "Question sur un produit"],
      ["availability", "Disponibilité d'un produit"],
      ["payment", "Problème de paiement"],
      ["invoice", "Demande de facture"],
    ],
  },
  {
    label: "Compte et assistance",
    requests: [
      ["account", "Problème avec mon compte"],
      ["personal_info", "Modifier mes informations personnelles"],
      ["technical", "Problème technique"],
      ["gdpr_access", "Accéder à mes données personnelles"],
      ["gdpr_rectification", "Rectifier mes données personnelles"],
      ["gdpr_deletion", "Supprimer mes données personnelles"],
      ["gdpr_opposition", "M'opposer à l'utilisation de mes données"],
      ["gdpr_portability", "Récupérer mes données personnelles"],
    ],
  },
  {
    label: "Autres demandes",
    requests: [
      ["partnership", "Demande de partenariat"],
      ["professional", "Demande professionnelle"],
      ["general", "Question générale"],
      ["other", "Autre demande"],
    ],
  },
] as const;

const ORDER_REQUIRED = [
  "order_question",
  "order_confirmation",
  "order_change",
  "order_cancel",
  "tracking",
  "delivery_delay",
  "not_received",
  "address_change",
  "return",
  "exchange",
  "refund",
  "damaged",
  "missing_item",
];

const REQUEST_CATEGORIES: Record<string, string> = {
  order_question: "question",
  order_confirmation: "question",
  order_change: "question",
  order_cancel: "question",
  tracking: "question",
  delivery_delay: "complaint",
  not_received: "complaint",
  address_change: "question",
  return: "complaint",
  exchange: "complaint",
  refund: "complaint",
  damaged: "complaint",
  missing_item: "complaint",
  product_question: "question",
  availability: "question",
  payment: "complaint",
  invoice: "question",
  account: "question",
  personal_info: "question",
  technical: "complaint",
  gdpr_access: "gdpr",
  gdpr_rectification: "gdpr",
  gdpr_deletion: "gdpr",
  gdpr_opposition: "gdpr",
  gdpr_portability: "gdpr",
  partnership: "other",
  professional: "other",
  general: "question",
  other: "other",
};

export function ContactForm() {
  const [state, action, pending] = useActionState(contactAction, null);
  const [requestType, setRequestType] = useState("order_question");

  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};
  const needsOrder = ORDER_REQUIRED.includes(requestType);
  const category = REQUEST_CATEGORIES[requestType] ?? "other";

  if (state?.ok) {
    return (
      <Alert tone="success" title="Message envoyé">
        {state.message}
      </Alert>
    );
  }

  return (
    <form
      onSubmit={submitWithoutReset(action)}
      className="grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2"
    >
      <Field label="Nom complet" htmlFor="c-name" error={fe.name?.[0]}>
        <Input
          id="c-name"
          name="name"
          required
          autoComplete="name"
          placeholder="Votre nom"
        />
      </Field>

      <Field label="Adresse e-mail" htmlFor="c-email" error={fe.email?.[0]}>
        <Input
          id="c-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="vous@exemple.fr"
        />
      </Field>

      <Field label="Votre demande concerne" htmlFor="c-request">
        <select
          id="c-request"
          name="requestType"
          value={requestType}
          onChange={(event) => setRequestType(event.target.value)}
          required
          className="w-full rounded-xl border border-line bg-white px-3 py-3 text-sm"
        >
          {GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.requests.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>

      <Field label="Sujet" htmlFor="c-sub" error={fe.subject?.[0]}>
        <Input
          id="c-sub"
          name="subject"
          required
          placeholder="Résumez votre demande"
        />
      </Field>

      <input type="hidden" name="category" value={category} />

      {needsOrder && (
        <Field
          label="Numéro de commande"
          htmlFor="c-order"
          error={fe.orderNumber?.[0]}
          className="sm:col-span-2"
        >
          <Input
            id="c-order"
            name="orderNumber"
            required
            placeholder="Ex. QSD-2026-000001"
          />
        </Field>
      )}

      <Field
        label="Votre message"
        htmlFor="c-msg"
        error={fe.message?.[0]}
        className="sm:col-span-2"
      >
        <Textarea
          id="c-msg"
          name="message"
          rows={6}
          required
          minLength={10}
          maxLength={5000}
          placeholder="Expliquez-nous votre demande avec le plus de détails possible..."
        />
      </Field>

      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <p className="text-xs text-muted sm:col-span-2">
        Vos données personnelles sont utilisées uniquement pour traiter votre
        demande. Consultez notre politique de confidentialité pour en savoir
        plus.
      </p>

      {state && !state.ok && (
        <Alert tone="error" className="sm:col-span-2">
          {state.error}
        </Alert>
      )}

      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Envoi en cours..." : "Envoyer ma demande"}
        </Button>
      </div>
    </form>
  );
}
