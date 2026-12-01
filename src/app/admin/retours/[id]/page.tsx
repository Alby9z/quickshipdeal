import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Select, Textarea, Input, Checkbox } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { returnStatusAction, returnMessageAdminAction, refundAction } from "@/actions/admin-ops";
import { legalRefundDeadline, RETURN_STATUS_LABELS, RETURN_TRANSITIONS, RETURN_TYPE_LABELS } from "@/modules/returns/service";
import { getSetting } from "@/modules/settings/service";
import { formatDate } from "@/lib/utils";
import { centsToInput, formatEuros as formatPrice } from "@/lib/money";
import { integrationStatus } from "@/lib/env";

export const metadata = { title: "Demande après-vente" };

export default async function ReturnDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("return:write");
  const { id } = await params;
  const r = await db.returnRequest.findUnique({
    where: { id },
    include: {
      order: { include: { items: true, refunds: { orderBy: { createdAt: "desc" } }, shipments: true } },
      events: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
    },
  });
  if (!r) notFound();
  const business = await getSetting("business");
  const lines = (r.items as { orderItemId: string; quantity: number }[]).map((l) => ({ ...l, item: r.order.items.find((i) => i.id === l.orderItemId) }));
  const suggested = lines.reduce((a, l) => a + (l.item ? l.item.unitPriceCents * l.quantity : 0), 0);
  const deadline = legalRefundDeadline(r);
  const late = deadline && deadline < new Date() && !["REFUNDED", "CLOSED", "REJECTED"].includes(r.status);
  const next = RETURN_TRANSITIONS[r.status];
  return (
    <>
      <AdminTitle
        title={`Demande ${r.number}`}
        description={<>Commande <Link className="text-electric-600" href={`/admin/commandes/${r.orderId}`}>{r.order.number}</Link> · {r.order.email} · {formatDate(r.createdAt, true)} · <Badge>{RETURN_STATUS_LABELS[r.status]}</Badge> <Badge tone={r.type === "WITHDRAWAL" ? "orange" : "electric"}>{RETURN_TYPE_LABELS[r.type]}</Badge></>}
        actions={<Link href="/admin/retours" className="text-sm text-muted">← Après-vente</Link>}
      />
      {deadline && (
        <Alert tone={late ? "error" : "warning"} className="mb-6" title={late ? "Échéance légale dépassée" : "Échéance légale de remboursement"}>
          Rétractation : remboursement (produits + livraison standard) au plus tard le {formatDate(deadline)} (14 jours après la demande, art. L221-24 du Code de la consommation). Il peut être différé jusqu&apos;à réception du retour ou de la preuve d&apos;expédition.
        </Alert>
      )}
      {r.status === "APPROVED" && !business.returnAddress && (
        <Alert tone="warning" className="mb-6" title="Adresse de retour non renseignée">Renseignez l&apos;adresse réelle de retour dans Réglages → Informations légales avant d&apos;envoyer des instructions.</Alert>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Panel title="Demande">
            {r.details && <p className="whitespace-pre-line text-sm">{r.details}</p>}
            <ul className="mt-4 space-y-1 text-sm">{lines.map((l) => <li key={l.orderItemId}>{l.item?.productName ?? "Article"}{l.item?.variantName ? ` (${l.item.variantName})` : ""} × {l.quantity} — {l.item ? formatPrice(l.item.unitPriceCents * l.quantity) : ""}</li>)}</ul>
            <p className="mt-3 text-xs text-muted">Statut commande : {r.order.status} · Paiement : {r.order.paymentStatus} · Déjà remboursé : {formatPrice(r.order.refundedCents)}</p>
          </Panel>
          <Panel title="Historique et échanges">
            <ol className="space-y-3">
              {r.events.map((e) => (
                <li key={e.id} className={`rounded-xl p-3 text-sm ${e.isInternal ? "border border-dashed border-amber-300 bg-amber-50" : e.fromStaff ? "bg-electric-50" : "bg-surface"}`}>
                  <p className="text-xs text-muted">
                    {formatDate(e.createdAt, true)} · {e.fromStaff ? (e.author?.name ?? "Équipe / système") : "Client"}
                    {e.toStatus ? ` · ${e.fromStatus ? `${RETURN_STATUS_LABELS[e.fromStatus]} → ` : ""}${RETURN_STATUS_LABELS[e.toStatus]}` : ""}
                    {e.isInternal ? " · note interne" : ""}
                  </p>
                  {e.message && <p className="mt-1 whitespace-pre-line">{e.message}</p>}
                </li>
              ))}
            </ol>
            <AdminForm action={returnMessageAdminAction} submit="Envoyer" className="mt-4 space-y-3">
              <input type="hidden" name="id" value={r.id} />
              <Textarea name="message" placeholder="Message au client (envoyé par e-mail) ou note interne" className="min-h-20" required />
              <Checkbox name="internal" label="Note interne (non visible du client)" />
            </AdminForm>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Changer le statut">
            {next.length === 0 ? <p className="text-sm text-muted">Demande clôturée.</p> : (
              <AdminForm action={returnStatusAction} submit="Enregistrer">
                <input type="hidden" name="id" value={r.id} />
                <Select name="status" defaultValue={next[0]}>{next.map((k) => <option key={k} value={k}>{RETURN_STATUS_LABELS[k]}</option>)}</Select>
                <Textarea name="message" placeholder="Message au client (obligatoire en cas de refus ; pour une acceptation : adresse de retour réelle et délai)" className="min-h-24" />
                <Textarea name="internalNote" placeholder="Note interne (facultative)" className="min-h-16" />
              </AdminForm>
            )}
          </Panel>
          <Panel title="Remboursements de la commande">
            {r.order.refunds.length === 0 ? <p className="text-sm text-muted">Aucun.</p> : (
              <ul className="space-y-1 text-sm">{r.order.refunds.map((x) => <li key={x.id}>{formatDate(x.createdAt)} · {formatPrice(x.amountCents)} · {x.status}{x.returnRequestId === r.id ? " · lié à cette demande" : ""}</li>)}</ul>
            )}
          </Panel>
          {hasPermission(user, "order:refund") && (
            <Panel title="Rembourser">
              {!integrationStatus().stripe ? <p className="text-sm text-muted">Stripe non configuré : remboursement impossible depuis le site.</p> : (
                <AdminForm action={refundAction} submit="Rembourser via Stripe (argent réel)" variant="danger" confirm="Remboursement RÉEL via Stripe. Confirmer ?">
                  <input type="hidden" name="orderId" value={r.orderId} /><input type="hidden" name="returnRequestId" value={r.id} />
                  <Input name="amount" defaultValue={centsToInput(suggested)} aria-label="Montant" />
                  <Input name="reason" defaultValue={`Demande ${r.number}`} />
                  <p className="text-xs text-muted">Partiel ou total. Le statut passe à « Remboursée » à la confirmation Stripe (webhook).</p>
                </AdminForm>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
