import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";
import { ActionForm } from "@/components/account/forms";
import { Field, Textarea } from "@/components/ui/form";
import { returnMessageAction } from "@/actions/customer";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS } from "@/modules/returns/service";

export const metadata = { title: "Suivi de ma demande", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const user = await requireUser(`/compte/retours/${number}`);
  // Filtre sur le propriétaire : la demande d'un autre client renvoie 404 (aucune fuite d'existence).
  const r = await db.returnRequest.findFirst({
    where: { number, userId: user.id },
    include: { order: { include: { items: true } }, events: { where: { isInternal: false }, orderBy: { createdAt: "asc" } } },
  });
  if (!r) notFound();
  const lines = (r.items as { orderItemId: string; quantity: number }[]).map((l) => ({ ...l, item: r.order.items.find((i) => i.id === l.orderItemId) }));
  return (
    <div className="space-y-6">
      <Link href="/compte/retours" className="text-sm text-muted">← Mes retours</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Demande {r.number}</h1>
        <Badge tone={r.status === "REJECTED" ? "red" : r.status === "REFUNDED" ? "green" : "electric"}>{RETURN_STATUS_LABELS[r.status]}</Badge>
      </div>
      <section className="rounded-2xl border border-line bg-white p-6 text-sm">
        <p><strong>Type :</strong> {RETURN_TYPE_LABELS[r.type]}</p>
        <p className="mt-1"><strong>Commande :</strong> <Link className="text-electric-500 underline" href={`/compte/commandes/${r.order.number}`}>{r.order.number}</Link> · demandée le {formatDate(r.createdAt)}</p>
        <ul className="mt-3 list-disc pl-5">{lines.map((l) => <li key={l.orderItemId}>{l.item?.productName ?? "Article"}{l.item?.variantName ? ` (${l.item.variantName})` : ""} × {l.quantity}</li>)}</ul>
        {r.type === "WITHDRAWAL" && <p className="mt-3 text-muted">Rétractation : le remboursement (produits + frais de livraison standard) intervient au plus tard 14 jours après votre demande ; il peut être différé jusqu&apos;à la réception des produits retournés.</p>}
      </section>
      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-4 text-lg font-bold">Historique et échanges</h2>
        <ol className="space-y-3" data-testid="return-history">
          {r.events.map((e) => (
            <li key={e.id} className={`rounded-xl p-4 text-sm ${e.fromStaff ? "bg-electric-50" : "bg-surface"}`}>
              <p className="text-xs text-muted">{formatDate(e.createdAt, true)} · {e.fromStaff ? "Équipe QuickShipDeals" : "Vous"}{e.toStatus ? ` · statut : ${RETURN_STATUS_LABELS[e.toStatus]}` : ""}</p>
              {e.message && <p className="mt-1 whitespace-pre-line">{e.message}</p>}
            </li>
          ))}
        </ol>
        {r.status !== "CLOSED" && (
          <ActionForm action={returnMessageAction} submit="Envoyer" className="mt-5 space-y-3">
            <input type="hidden" name="returnNumber" value={r.number} />
            <Field label="Ajouter un message" htmlFor="msg"><Textarea id="msg" name="message" rows={3} required minLength={2} maxLength={3000} /></Field>
          </ActionForm>
        )}
      </section>
    </div>
  );
}
