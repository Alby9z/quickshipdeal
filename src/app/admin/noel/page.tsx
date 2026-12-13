import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel, Table, Td } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatEuros } from "@/lib/money";
import { getSetting } from "@/modules/settings/service";
import { isChristmasSeason } from "@/modules/seasonal/christmas";
import { CHRISTMAS_COUPONS, simulateCoupon, type SimProduct } from "@/modules/seasonal/coupons";
import { saveSeasonalAction, seedChristmasBannersAction, seedChristmasCouponsAction } from "@/actions/admin-seasonal";

export const metadata = { title: "Noël" };
export const dynamic = "force-dynamic";

const describe = (c: (typeof CHRISTMAS_COUPONS)[number]) =>
  c.type === "PERCENT" ? `−${c.value / 100} %` : c.type === "FIXED" ? `−${formatEuros(c.value)}` : "Livraison offerte";

export default async function ChristmasAdmin() {
  await requireStaff("promotion:write");
  const [seasonal, tax, coupons, banners, rate, rows] = await Promise.all([
    getSetting("seasonal"),
    getSetting("tax"),
    db.coupon.findMany({ where: { code: { in: CHRISTMAS_COUPONS.map((c) => c.code) } } }),
    db.announcementBanner.count({ where: { linkUrl: "/noel" } }),
    db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" } }, orderBy: [{ position: "asc" }, { priceCents: "asc" }] }),
    db.product.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { id: true, name: true, priceCents: true, costPriceCents: true, vatRateBps: true, supplierId: true, supplierProducts: { select: { freightCents: true } } },
    }),
  ]);
  const active = isChristmasSeason(seasonal);
  // Hypothèse prudente : TVA normale si le régime n'est pas encore choisi.
  const vat = (bps: number) => (tax.vatMode === "FRANCHISE" ? 0 : bps);
  const shipping = rate ? { priceCents: rate.priceCents, freeAboveCents: rate.freeAboveCents } : { priceCents: 490, freeAboveCents: 4900 };
  const products: SimProduct[] = rows.map((p) => {
    const known = p.supplierProducts.map((s) => s.freightCents).filter((x): x is number => x != null);
    return { id: p.id, name: p.name, priceCents: p.priceCents, costCents: p.costPriceCents, freightCents: p.supplierId ? (known.length ? Math.max(...known) : null) : 0, vatRateBps: vat(p.vatRateBps) };
  });
  const sims = CHRISTMAS_COUPONS.map((c) => ({ c, sim: simulateCoupon(c, products, shipping, vat(tax.defaultVatRateBps)), row: coupons.find((x) => x.code === c.code) }));

  return (
    <>
      <AdminTitle title="Noël" description="Habillage de fête de la boutique, codes promo de Noël et bandeaux associés." />

      <Panel title="Habillage de Noël" className="mb-6">
        <p className="mb-3 text-sm">
          État actuel : {active ? <Badge tone="green">affiché sur la boutique</Badge> : <Badge>masqué</Badge>} — bandeau festif, bloc de Noël en page d&apos;accueil,
          page <Link href="/noel" className="text-electric-500 underline">/noel</Link> et lien « Idées cadeaux de Noël » dans le menu Boutique.
        </p>
        <AdminForm action={saveSeasonalAction} submit="Enregistrer">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="flex items-end"><Checkbox name="christmasEnabled" label="Activer l'habillage de Noël" defaultChecked={seasonal.christmasEnabled} /></div>
            <div className="flex items-end"><Checkbox name="snow" label="Neige animée" defaultChecked={seasonal.snow} /></div>
            <Field label="Du (MM-JJ)"><Input name="christmasStart" defaultValue={seasonal.christmasStart} pattern="\d{2}-\d{2}" required /></Field>
            <Field label="Au, inclus (MM-JJ)"><Input name="christmasEnd" defaultValue={seasonal.christmasEnd} pattern="\d{2}-\d{2}" required /></Field>
          </div>
        </AdminForm>
      </Panel>

      <Panel title="Codes promo de Noël" className="mb-6">
        <Alert tone="info" className="mb-4">
          Garde-fou permanent : au panier, un code n&apos;est appliqué que si la commande remisée couvre encore son coût complet (achat fournisseur + transport fournisseur par article + frais de paiement).
          Sinon le client voit « ce code ne s&apos;applique pas à ce panier ». Simulation ci-dessous : un panier composé d&apos;un seul produit, en quantité suffisante pour atteindre le minimum du code,
          TVA {tax.vatMode === "FRANCHISE" ? "en franchise" : `${tax.defaultVatRateBps / 100} %`}{tax.vatMode === "UNCONFIGURED" ? " (hypothèse prudente : régime non choisi)" : ""}.
        </Alert>
        <Table head={["Code", "Remise", "Panier min.", "Produits où le code passe", "Refusé (marge)", "Refusé (coût inconnu)", "État"]}>
          {sims.map(({ c, sim, row }) => (
            <tr key={c.code}>
              <Td className="font-mono font-bold">{c.code}</Td>
              <Td>{describe(c)}</Td>
              <Td>{formatEuros(c.minSubtotalCents ?? 0)}</Td>
              <Td>{sim.ok} / {sim.total}</Td>
              <Td>{sim.loss}{sim.worst.length > 0 && <span className="block text-xs text-muted">ex. {sim.worst.slice(0, 2).map((w) => w.name).join(", ")}</span>}</Td>
              <Td>{sim.unknown}</Td>
              <Td>{row ? <Badge tone={row.isActive ? "green" : "neutral"}>{row.isActive ? "actif" : "créé, désactivé"}</Badge> : <Badge tone="amber">pas encore créé</Badge>}</Td>
            </tr>
          ))}
        </Table>
        <div className="mt-4 flex flex-wrap gap-3">
          <AdminForm action={seedChristmasCouponsAction} submit="Créer les codes de Noël (désactivés)" variant="outline" inline />
          <Link href="/admin/coupons" className="self-center text-sm font-semibold text-electric-500 hover:underline">Activer ou modifier dans Coupons →</Link>
        </div>
      </Panel>

      <Panel title="Bandeaux de Noël">
        <p className="mb-3 text-sm text-muted">
          Pendant la période, le bandeau du haut passe aux couleurs de Noël et affiche automatiquement « C&apos;est bientôt Noël : découvrez nos idées cadeaux ».
          Les bandeaux qui annoncent les codes NOEL5 et NOEL10 sont créés désactivés : activez-les en même temps que les codes. ({banners} bandeau(x) vers /noel existant(s).)
        </p>
        <AdminForm action={seedChristmasBannersAction} submit="Créer les bandeaux de Noël (désactivés)" variant="outline" inline />
      </Panel>
    </>
  );
}
