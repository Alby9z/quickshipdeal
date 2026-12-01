import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { findOrderForUser } from "@/modules/orders/queries";
import { db } from "@/lib/db";
import { OrderDetail } from "@/components/shop/order-detail";
import { ActionForm } from "@/components/account/forms";
import { requestReturnAction, submitReviewAction } from "@/actions/customer";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ALLOWED_ORDER_STATUSES, RETURN_TYPE_LABELS } from "@/modules/returns/service";
import type { ReturnType } from "@prisma/client";

export const metadata = { title: "Détail de commande", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const user = await requireUser("/compte/commandes");
  const order = await findOrderForUser(user.id, (await params).number);
  if (!order) notFound();
  const returnTypes = (Object.keys(ALLOWED_ORDER_STATUSES) as ReturnType[]).filter((t) => t !== "OTHER" && ALLOWED_ORDER_STATUSES[t].includes(order.status));
  const canReview = ["DELIVERED", "RETURN_REQUESTED", "RETURN_RECEIVED", "PARTIALLY_REFUNDED"].includes(order.status);
  const reviews = canReview ? await db.review.findMany({ where: { orderItemId: { in: order.items.map((i) => i.id) } } }) : [];
  return (
    <div className="space-y-8">
      <OrderDetail order={order} invoiceBase="/compte/factures" />
      {returnTypes.length > 0 && (
        <details className="rounded-2xl border border-line bg-white p-6" id="retour">
          <summary className="cursor-pointer text-lg font-bold">Un problème ? Retour, réclamation ou annulation</summary>
          <ActionForm action={requestReturnAction} submit="Envoyer la demande" className="mt-4 space-y-4">
            <input type="hidden" name="orderId" value={order.id} />
            <Field label="Type de demande" htmlFor="type">
              <Select id="type" name="type" required defaultValue="">
                <option value="" disabled>Choisir…</option>
                {returnTypes.map((t) => <option key={t} value={t}>{RETURN_TYPE_LABELS[t]}</option>)}
              </Select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Articles concernés <span className="font-normal text-muted">(ignoré pour une annulation ou un colis non reçu : toute la commande)</span></legend>
              {order.items.map((i) => (
                <div key={i.id} className="flex items-center gap-3 text-sm">
                  <input type="checkbox" name="item" value={i.id} id={`it-${i.id}`} className="size-5 accent-orange-500" />
                  <label htmlFor={`it-${i.id}`} className="flex-1">{i.productName}{i.variantName ? ` (${i.variantName})` : ""}</label>
                  <input type="number" name={`qty-${i.id}`} min={1} max={i.quantity} defaultValue={i.quantity} aria-label="Quantité" className="h-10 w-16 rounded-lg border border-line px-2" />
                </div>
              ))}
            </fieldset>
            <Field label="Description du problème" htmlFor="details" hint="Obligatoire sauf rétractation / annulation / colis non reçu. Joignez vos photos en répondant à l'e-mail de confirmation."><Textarea id="details" name="details" rows={3} maxLength={2000} /></Field>
            <p className="text-xs text-muted">Rétractation : 14 jours après réception, sans motif. Produit défectueux ou non conforme : garantie légale de conformité de 2 ans.</p>
          </ActionForm>
        </details>
      )}
      {canReview && (
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold">Donner mon avis</h2>
          <div className="mt-4 space-y-6">
            {order.items.filter((i) => i.productId).map((i) => {
              const r = reviews.find((x) => x.orderItemId === i.id);
              return (
                <div key={i.id} className="rounded-xl bg-surface p-4">
                  <p className="font-semibold">{i.productName}</p>
                  {r && <p className="text-xs text-muted">Avis {r.status === "APPROVED" ? "publié" : r.status === "PENDING" ? "en attente de modération" : "refusé"}</p>}
                  <ActionForm action={submitReviewAction} submit={r ? "Modifier mon avis" : "Publier mon avis"} variant="night" className="mt-3 grid gap-3 sm:grid-cols-[120px_1fr]">
                    <input type="hidden" name="orderItemId" value={i.id} />
                    <Field label="Note" htmlFor={`r-${i.id}`}><Select id={`r-${i.id}`} name="rating" defaultValue={r?.rating ?? 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</Select></Field>
                    <Field label="Titre" htmlFor={`t-${i.id}`}><Input id={`t-${i.id}`} name="title" defaultValue={r?.title ?? ""} /></Field>
                    <Field label="Votre avis" htmlFor={`b-${i.id}`} className="sm:col-span-2"><Textarea id={`b-${i.id}`} name="body" rows={3} defaultValue={r?.body ?? ""} required minLength={10} /></Field>
                  </ActionForm>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
