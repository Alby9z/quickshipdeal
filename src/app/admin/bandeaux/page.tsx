import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Input, Select, Checkbox, Field } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { toParisLocal } from "@/lib/paris-time";
import { formatEuros } from "@/lib/money";
import { deleteBannerAction, saveBannerAction, seedBannersAction, toggleBannerAction } from "@/actions/admin-banners";
import { freeShippingThresholdCents, isBannerLive } from "@/modules/banners/service";
import type { AnnouncementBanner } from "@prisma/client";

export const metadata = { title: "Bandeaux" };
export const dynamic = "force-dynamic";

type Opt = { id: string; name: string };

function BannerFields({ b, products, categories }: { b?: AnnouncementBanner; products: Opt[]; categories: Opt[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {b && <input type="hidden" name="id" value={b.id} />}
      <Field label="Message *" hint="« {seuil} » affiche le seuil de livraison gratuite configuré" className="sm:col-span-3"><Input name="message" defaultValue={b?.message} maxLength={140} required /></Field>
      <Field label="Ordre"><Input name="position" type="number" min={0} defaultValue={b?.position ?? 0} /></Field>
      <Field label="Lien" hint="/promotions ou https://…" className="sm:col-span-2"><Input name="linkUrl" defaultValue={b?.linkUrl ?? ""} placeholder="/promotions" /></Field>
      <Field label="Texte du lien" className="sm:col-span-2"><Input name="linkLabel" defaultValue={b?.linkLabel ?? ""} placeholder="Voir les offres" maxLength={40} /></Field>
      <Field label="Produit concerné" hint="Lien vers sa fiche si aucun lien" className="sm:col-span-2"><Select name="productId" defaultValue={b?.productId ?? ""}><option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      <Field label="Catégorie concernée" hint="Lien vers la catégorie si aucun lien" className="sm:col-span-2"><Select name="categoryId" defaultValue={b?.categoryId ?? ""}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Début (heure de Paris)"><Input name="startsAt" type="datetime-local" defaultValue={toParisLocal(b?.startsAt)} /></Field>
      <Field label="Fin (heure de Paris)"><Input name="endsAt" type="datetime-local" defaultValue={toParisLocal(b?.endsAt)} /></Field>
      <div className="flex items-end"><Checkbox name="isActive" label="Actif" defaultChecked={b?.isActive ?? true} /></div>
    </div>
  );
}

export default async function Banners() {
  await requireStaff("promotion:write");
  const now = new Date();
  const [rows, products, categories, threshold] = await Promise.all([
    db.announcementBanner.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    db.product.findMany({ where: { status: "PUBLISHED", deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { isVisible: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    freeShippingThresholdCents(),
  ]);
  return (
    <>
      <AdminTitle title="Bandeaux défilants" description="Messages affichés en haut de la boutique : dates, liens, produits ou catégories concernés." />
      <Alert tone="info">Seuil de livraison gratuite actuel : <strong>{threshold != null ? formatEuros(threshold) : "aucun"}</strong>. Un message contenant « {"{seuil}"} » est masqué s&apos;il n&apos;existe aucun seuil. Un bandeau lié à un produit dépublié ou une catégorie masquée n&apos;est pas affiché.</Alert>
      <Panel title="Nouveau bandeau" className="my-6"><AdminForm action={saveBannerAction} submit="Créer"><BannerFields products={products} categories={categories} /></AdminForm></Panel>
      {rows.length === 0 && (
        <Panel className="mb-6"><p className="mb-3 text-sm text-muted">Aucun bandeau. Vous pouvez créer les 4 messages d&apos;exemple (désactivés) puis les activer.</p><AdminForm action={seedBannersAction} submit="Créer les exemples" variant="outline" /></Panel>
      )}
      <div className="space-y-3">
        {rows.map((b) => {
          const live = isBannerLive(b, now);
          return (
            <details key={b.id} className="rounded-2xl border border-line bg-white">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <span className="flex items-center gap-2 font-semibold">{b.message} <Badge tone={live ? "green" : b.isActive ? "electric" : "neutral"}>{live ? "affiché" : b.isActive ? "programmé / expiré" : "désactivé"}</Badge></span>
                <span className="text-muted">{b.startsAt ? formatDate(b.startsAt, true) : "dès maintenant"} → {b.endsAt ? formatDate(b.endsAt, true) : "sans fin"}</span>
              </summary>
              <div className="space-y-3 border-t border-line p-4">
                <div className="flex flex-wrap gap-2">
                  <AdminForm action={toggleBannerAction} submit={b.isActive ? "Désactiver" : "Activer"} inline variant={b.isActive ? "outline" : "primary"}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="isActive" value={b.isActive ? "0" : "1"} /></AdminForm>
                  <AdminForm action={deleteBannerAction} submit="Supprimer" inline variant="danger" confirm="Supprimer ce bandeau ?"><input type="hidden" name="id" value={b.id} /></AdminForm>
                </div>
                <AdminForm action={saveBannerAction} submit="Enregistrer"><BannerFields b={b} products={products} categories={categories} /></AdminForm>
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}
