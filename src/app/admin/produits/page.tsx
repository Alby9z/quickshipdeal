/* eslint-disable @next/next/no-img-element -- Images produits provenant des fournisseurs */
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Table, Td, Pager, SearchBar } from "@/components/admin/ui";
import { Badge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatEuros, marginRateBps } from "@/lib/money";
import { AVAILABILITY_LABELS } from "@/components/shop/product-card";
import type { Prisma } from "@prisma/client";
import { AdminForm } from "@/components/admin/action-form";
import { bulkProductsAction } from "@/actions/admin-products";

export const metadata = { title: "Produits" };
const PER = 25;
const STATUS = { DRAFT: ["Brouillon", "neutral"], PUBLISHED: ["Publié", "green"], ARCHIVED: ["Archivé", "amber"] } as const;

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; fournisseur?: string; categorie?: string; selection?: string; dispo?: string }> }) {
  const user = await requireStaff("product:read");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ProductWhereInput = { deletedAt: null };
  if (sp.q) where.OR = [{ name: { contains: sp.q, mode: "insensitive" } }, { sku: { contains: sp.q, mode: "insensitive" } }, { supplierReference: { contains: sp.q, mode: "insensitive" } }];
  if (sp.status === "DRAFT" || sp.status === "PUBLISHED" || sp.status === "ARCHIVED") where.status = sp.status;
  if (sp.fournisseur) where.supplierId = sp.fournisseur;
  if (sp.categorie && !sp.q) where.OR = [{ primaryCategoryId: sp.categorie }, { primaryCategory: { parentId: sp.categorie } }];
  if (sp.selection === "1") where.isFeatured = true;
  if (sp.dispo === "indispo") where.availability = { in: ["OUT_OF_STOCK", "DISCONTINUED"] };
  if (sp.q && sp.categorie) {
    // Recherche ET catégorie : les deux conditions OR sont combinées.
    where.AND = [{ OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { sku: { contains: sp.q, mode: "insensitive" } }, { supplierReference: { contains: sp.q, mode: "insensitive" } }] }, { OR: [{ primaryCategoryId: sp.categorie }, { primaryCategory: { parentId: sp.categorie } }] }];
    delete where.OR;
  }
  const [rows, total, suppliers, categories] = await Promise.all([
    db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { images: { take: 1, orderBy: { position: "asc" } }, inventory: true, primaryCategory: { select: { name: true } }, supplier: { select: { name: true } } } }),
    db.product.count({ where }),
    db.supplier.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { parentId: null }, select: { id: true, name: true, children: { select: { id: true, name: true }, orderBy: { position: "asc" } } }, orderBy: { position: "asc" } }),
  ]);
  const canWrite = hasPermission(user, "product:write");
  const qs = new URLSearchParams(Object.entries({ q: sp.q, status: sp.status, fournisseur: sp.fournisseur, categorie: sp.categorie, selection: sp.selection, dispo: sp.dispo }).filter((e): e is [string, string] => Boolean(e[1])));
  const sel = "h-10 rounded-xl border border-line bg-white px-3 text-sm";
  const canMargin = hasPermission(user, "analytics:read");
  return (
    <>
      <AdminTitle title="Produits" description={`${total} produit(s)`} actions={<div className="flex gap-2"><Button asChild variant="outline"><Link href="/admin/produits/audit">Audit du catalogue</Link></Button>{hasPermission(user, "product:write") && <Button asChild><Link href="/admin/produits/nouveau">Nouveau produit</Link></Button>}</div>} />
      <SearchBar placeholder="Nom, SKU, référence fournisseur" defaultValue={sp.q} extra={
        <>
          <select name="status" defaultValue={sp.status ?? ""} className={sel} aria-label="Statut">
            <option value="">Tous les statuts</option><option value="PUBLISHED">Publiés</option><option value="DRAFT">Brouillons</option><option value="ARCHIVED">Archivés</option>
          </select>
          <select name="fournisseur" defaultValue={sp.fournisseur ?? ""} className={sel} aria-label="Fournisseur">
            <option value="">Tous les fournisseurs</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <select name="categorie" defaultValue={sp.categorie ?? ""} className={sel} aria-label="Catégorie">
            <option value="">Toutes les catégories</option>
            {categories.map((c) => [<option key={c.id} value={c.id}>{c.name}</option>, ...c.children.map((k) => <option key={k.id} value={k.id}>— {k.name}</option>)])}
          </select>
          <select name="dispo" defaultValue={sp.dispo ?? ""} className={sel} aria-label="Disponibilité">
            <option value="">Toute disponibilité</option><option value="indispo">Indisponibles chez le fournisseur</option>
          </select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="selection" value="1" defaultChecked={sp.selection === "1"} /> Notre sélection</label>
        </>} />
      <AdminForm action={bulkProductsAction} submit="Appliquer aux produits cochés" inline className="mb-2 items-center">
        {canWrite && (
          <select name="op" defaultValue="publish" className={sel} aria-label="Action groupée">
            <option value="publish">Publier (contrôle prix, photo, catégorie)</option>
            <option value="unpublish">Repasser en brouillon</option>
            <option value="feature">Ajouter à « Notre sélection »</option>
            <option value="unfeature">Retirer de « Notre sélection »</option>
          </select>
        )}
      <Table head={["", "Produit", "Statut", "Prix TTC", canMargin ? "Marge" : "", "Stock", "Disponibilité", "Ventes"]} empty={rows.length === 0}>
        {rows.map((p) => {
          const [label, tone] = STATUS[p.status];
          const avail = AVAILABILITY_LABELS[p.availability];
          const stock = p.inventory ? p.inventory.quantity - p.inventory.reserved : null;
          return (
            <tr key={p.id} className="hover:bg-surface/60">
              <Td>{canWrite && <input type="checkbox" name="ids" value={p.id} aria-label={`Sélectionner ${p.name}`} className="mr-2 align-middle" />}{p.images[0] ? <img src={p.images[0].url} alt="" className="size-10 rounded-lg object-cover" /> : <div className="size-10 rounded-lg bg-surface" />}</Td>
              <Td><Link href={`/admin/produits/${p.id}`} className="font-semibold hover:text-electric-600">{p.name}</Link><p className="text-xs text-muted">{p.isFeatured ? "★ " : ""}{p.sku}{p.primaryCategory ? ` · ${p.primaryCategory.name}` : ""}{p.supplier ? ` · ${p.supplier.name}` : ""}</p></Td>
              <Td><Badge tone={tone}>{label}</Badge></Td>
              <Td className="whitespace-nowrap">{formatEuros(p.salePriceCents ?? p.priceCents)}{p.salePriceCents != null && <span className="ml-1 text-xs text-muted line-through">{formatEuros(p.priceCents)}</span>}</Td>
              <Td>{canMargin ? `${(marginRateBps(p.salePriceCents ?? p.priceCents, p.costPriceCents, p.vatRateBps) / 100).toFixed(1)} %` : ""}</Td>
              <Td className={stock != null && p.inventory && stock <= p.inventory.lowStockThreshold ? "font-semibold text-red-600" : ""}>{p.trackInventory ? stock ?? 0 : "non suivi"}</Td>
              <Td><Badge tone={avail.tone}>{avail.label}</Badge></Td>
              <Td>{p.salesCount}</Td>
            </tr>
          );
        })}
      </Table>
      </AdminForm>
      <Pager page={page} pages={Math.ceil(total / PER)} base={`/admin/produits?${qs.toString()}`} />
    </>
  );
}
