import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Badge, EmptyState } from "@/components/ui/misc";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS } from "@/modules/returns/service";

export const metadata = { title: "Mes retours et réclamations", robots: { index: false } };

export default async function Page() {
  const user = await requireUser("/compte/retours");
  const list = await db.returnRequest.findMany({ where: { userId: user.id }, include: { order: { select: { number: true } } }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="mb-6 text-3xl font-extrabold">Mes retours et réclamations</h1>
      {list.length === 0 ? <EmptyState title="Aucune demande en cours">Les demandes (retour, produit endommagé, colis non reçu, annulation…) se font depuis le détail d&apos;une <Link href="/compte/commandes" className="text-electric-500 underline">commande</Link>.</EmptyState> : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={`/compte/retours/${r.number}`} className="block rounded-2xl border border-line bg-white p-5 hover:border-electric-300">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{r.number} · commande {r.order.number}</p><Badge tone={r.status === "REJECTED" ? "red" : r.status === "REFUNDED" ? "green" : "electric"}>{RETURN_STATUS_LABELS[r.status]}</Badge></div>
                <p className="mt-1 text-sm text-muted">{RETURN_TYPE_LABELS[r.type]} · {formatDate(r.createdAt)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
