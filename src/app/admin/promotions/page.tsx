import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Input, Select, Checkbox, Field, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { savePromotionAction, togglePromotionAction } from "@/actions/admin-ops";
import { centsToInput, formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { toParisLocal } from "@/lib/paris-time";
import { effectivePrice, isPromotionLive, promoInputs } from "@/modules/pricing/pricing";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Promotions" };
export const dynamic = "force-dynamic";

type PromoRow = Prisma.PromotionGetPayload<{ include: { products: { include: { product: { select: { id: true; name: true; slug: true; priceCents: true; salePriceCents: true; saleStartsAt: true; saleEndsAt: true; costPriceCents: true; vatRateBps: true; variants: { where: { isActive: true }; select: { id: true; name: true; priceCents: true } } } } } }; history: true } }>;
type ProductOption = { id: string; name: string; category: string };

function status(p: { isActive: boolean; startsAt: Date; endsAt: Date | null }, now: Date) {
  if (!p.isActive) return { label: "désactivée", tone: "neutral" as const };
  if (p.startsAt > now) return { label: "programmée", tone: "electric" as const };
  if (p.endsAt && p.endsAt <= now) return { label: "terminée", tone: "neutral" as const };
  return { label: "en cours", tone: "green" as const };
}

function PromoFields({ p, products }: { p?: PromoRow; products: ProductOption[] }) {
  const selected = new Set(p?.products.map((x) => x.productId) ?? []);
  const byCat = new Map<string, ProductOption[]>();
  for (const x of products) byCat.set(x.category, [...(byCat.get(x.category) ?? []), x]);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Nom" className="sm:col-span-2"><Input name="name" defaultValue={p?.name} required /></Field>
      <Field label="Badge (facultatif)" hint="Ex. « Offre de saison ». Par défaut : Promo"><Input name="badgeLabel" defaultValue={p?.badgeLabel ?? ""} maxLength={30} /></Field>
      <Field label="Type"><Select name="type" defaultValue={p?.type ?? "PERCENT"}><option value="PERCENT">Pourcentage</option><option value="FIXED">Montant (€)</option></Select></Field>
      <Field label="Valeur"><Input name="value" defaultValue={p ? (p.type === "PERCENT" ? String(p.value / 100) : centsToInput(p.value)) : ""} required /></Field>
      <div className="flex flex-col justify-end gap-1"><Checkbox name="isActive" label="Active" defaultChecked={p?.isActive ?? true} /><Checkbox name="isFeatured" label="Mise en avant sur l'accueil" defaultChecked={p?.isFeatured ?? false} /></div>
      <Field label="Début * (heure de Paris)"><Input name="startsAt" type="datetime-local" defaultValue={toParisLocal(p?.startsAt ?? null)} required /></Field>
      <Field label="Fin (heure de Paris)"><Input name="endsAt" type="datetime-local" defaultValue={toParisLocal(p?.endsAt ?? null)} /></Field>
      <Field label="Description" className="sm:col-span-3"><Textarea name="description" defaultValue={p?.description ?? ""} className="min-h-16" /></Field>
      <fieldset className="sm:col-span-3"><legend className="mb-1 text-sm font-medium">Produits concernés</legend>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-line p-2">
          {products.length === 0 && <p className="text-xs text-muted">Aucun produit.</p>}
          {[...byCat.entries()].map(([cat, list]) => (
            <details key={cat} open={list.some((x) => selected.has(x.id))} className="border-b border-line py-1 last:border-0">
              <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted">{cat} ({list.length})</summary>
              <div className="grid gap-1 py-1 sm:grid-cols-2">{list.map((x) => <Checkbox key={x.id} name="productIds" value={x.id} label={x.name} defaultChecked={selected.has(x.id)} />)}</div>
            </details>
          ))}
        </div>
      </fieldset>
      {p && p.products.some((x) => x.product.variants.length > 0) && (
        <fieldset className="sm:col-span-3"><legend className="mb-1 text-sm font-medium">Variantes concernées (aucune case cochée = toutes les variantes)</legend>
          <div className="space-y-2 rounded-xl border border-line p-3">
            {p.products.filter((x) => x.product.variants.length > 0).map((x) => (
              <div key={x.productId}>
                <p className="text-xs font-semibold">{x.product.name}</p>
                <div className="flex flex-wrap gap-x-4">{x.product.variants.map((v) => <Checkbox key={v.id} name={`variants:${x.productId}`} value={v.id} label={v.name} defaultChecked={x.variantIds.includes(v.id)} />)}</div>
              </div>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export default async function Promotions() {
  await requireStaff("promotion:write");
  const now = new Date();
  const [rows, products] = await Promise.all([
    db.promotion.findMany({
      orderBy: { startsAt: "desc" },
      include: {
        products: { include: { product: { select: { id: true, name: true, slug: true, priceCents: true, salePriceCents: true, saleStartsAt: true, saleEndsAt: true, costPriceCents: true, vatRateBps: true, variants: { where: { isActive: true }, select: { id: true, name: true, priceCents: true } } } } } },
        history: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    }),
    db.product.findMany({ where: { deletedAt: null, status: "PUBLISHED" }, select: { id: true, name: true, primaryCategory: { select: { name: true } } }, orderBy: [{ primaryCategory: { name: "asc" } }, { name: "asc" }] }),
  ]);
  const options = products.map((x) => ({ id: x.id, name: x.name, category: x.primaryCategory?.name ?? "Sans catégorie" }));
  return (
    <>
      <AdminTitle title="Promotions" description="Réductions datées, par produit ou par variante, avec prix barré légal et contrôle de marge." actions={<Link href="/promotions" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Voir la page Promotions</Link>} />
      <Alert tone="info" title="Règles appliquées automatiquement">
        Le prix barré affiché est le prix le plus bas pratiqué pendant les 30 jours précédant la réduction (art. L112-1-1 du Code de la consommation). Une promotion est refusée si le prix promotionnel n&apos;est pas inférieur à ce prix de référence (fausse réduction) ou s&apos;il fait vendre à perte (coût CJ, transport CJ et frais de paiement comptés, livraison offerte).
      </Alert>
      <Panel title="Nouvelle promotion" className="my-6"><AdminForm action={savePromotionAction} submit="Créer"><PromoFields products={options} /></AdminForm></Panel>
      <div className="space-y-3">
        {rows.length === 0 && <p className="text-sm text-muted">Aucune promotion pour le moment.</p>}
        {rows.map((p) => {
          const st = status(p, now);
          return (
            <details key={p.id} className="rounded-2xl border border-line bg-white">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <span className="flex items-center gap-2 font-semibold">{p.name} <Badge tone={st.tone}>{st.label}</Badge>{p.isFeatured && <Badge tone="orange">accueil</Badge>}</span>
                <span className="text-muted">{p.type === "PERCENT" ? `−${p.value / 100} %` : `−${formatEuros(p.value)}`} · {formatDate(p.startsAt, true)} → {p.endsAt ? formatDate(p.endsAt, true) : "sans fin"} · {p.products.length} produit(s)</span>
              </summary>
              <div className="space-y-4 border-t border-line p-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-left text-muted"><tr><th className="py-1">Produit</th><th>Prix actuel</th><th>Prix de référence (30 j)</th><th>Prix promo</th><th>Réduction affichée</th></tr></thead>
                    <tbody>
                      {p.products.map((x) => {
                        const ep = effectivePrice({ ...x.product, promotions: promoInputs([{ ...x, promotion: { ...p, isActive: true, startsAt: new Date(0) } }]) }, now);
                        return (
                          <tr key={x.productId} className="border-t border-line">
                            <td className="py-1"><Link href={`/produit/${x.product.slug}`} className="hover:text-electric-600">{x.product.name}</Link>{x.variantIds.length > 0 && <span className="text-muted"> · {x.variantIds.length} variante(s)</span>}</td>
                            <td>{formatEuros(x.product.priceCents)}</td>
                            <td>{x.referencePriceCents != null ? formatEuros(x.referencePriceCents) : "—"}</td>
                            <td className="font-semibold">{formatEuros(ep.unitCents)}</td>
                            <td>{ep.discountPercent != null ? `−${ep.discountPercent} %` : "aucune (pas de prix barré)"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <AdminForm action={togglePromotionAction} submit={p.isActive ? "Désactiver" : "Activer"} variant={p.isActive ? "outline" : "primary"} inline>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="isActive" value={p.isActive ? "0" : "1"} />
                  {isPromotionLive(p, now) && <span className="text-xs text-muted">Visible en boutique en ce moment.</span>}
                </AdminForm>
                <AdminForm action={savePromotionAction} submit="Enregistrer"><PromoFields p={p} products={options} /></AdminForm>
                <ul className="text-xs text-muted">{p.history.map((h) => <li key={h.id}>{formatDate(h.createdAt, true)} · {h.action}</li>)}</ul>
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}
