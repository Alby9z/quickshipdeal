import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel, Stat } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { toParisLocal } from "@/lib/paris-time";
import { getNavCategories } from "@/modules/catalog/repository";
import { CAMPAIGN_KINDS, CAMPAIGN_STATUS, searchPromotableProducts } from "@/modules/newsletter/selection";
import { BRAND_BANNERS, NEWSLETTER_TEMPLATES, parseHeroImage, templateOf } from "@/modules/newsletter/templates";
import { discountLabel, listActiveOffers } from "@/modules/newsletter/offers";
import { campaignRecipients, campaignStats, previewCampaign, sendingStatus } from "@/modules/newsletter/campaigns";
import { addCampaignProductsAction, approveCampaignAction, cancelCampaignAction, duplicateCampaignAction, refreshCampaignAction, scheduleCampaignAction, sendCampaignAction, sendTestCampaignAction, updateCampaignAction } from "@/actions/admin-newsletter";
import type { ProductCardData } from "@/modules/catalog/repository";

export const metadata = { title: "Campagne newsletter" };
export const dynamic = "force-dynamic";

function ProductLabel({ p }: { p: ProductCardData }) {
  return (
    <span className="flex items-center gap-2">
      {p.image && <Image src={p.image.url} alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg border border-line object-cover" unoptimized />}
      <span className="min-w-0">
        <span className="line-clamp-1">{p.name}</span>
        <span className="text-xs"><strong>{formatEuros(p.price.unitCents)}</strong>{p.price.compareAtCents ? <span className="text-muted line-through"> {formatEuros(p.price.compareAtCents)}</span> : null}{p.price.discountPercent ? <span className="text-orange-600"> −{p.price.discountPercent} %</span> : null}</span>
      </span>
    </span>
  );
}

const Hidden = ({ id, section }: { id: string; section?: string }) => (
  <>
    <input type="hidden" name="id" value={id} />
    {section && <input type="hidden" name="section" value={section} />}
  </>
);

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; cat?: string; promo?: string; cree?: string }> }) {
  const staff = await requireStaff("promotion:write");
  const { id } = await params;
  const sp = await searchParams;
  const pv = await previewCampaign(id).catch(() => null);
  if (!pv) notFound();
  const c = pv.campaign;
  const searching = !!(sp.q || sp.cat || sp.promo);
  const [sending, recipients, stats, offersAvail, universes, found] = await Promise.all([
    sendingStatus(),
    campaignRecipients(c),
    campaignStats(c.id),
    listActiveOffers(),
    getNavCategories(),
    searching ? searchPromotableProducts({ q: sp.q, categorySlug: sp.cat, onSale: sp.promo === "1", limit: 30 }) : Promise.resolve([] as ProductCardData[]),
  ]);
  const st = CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS] ?? CAMPAIGN_STATUS.draft;
  const editable = ["draft", "scheduled", "approved"].includes(c.status);
  const tpl = templateOf(c.template);
  const hero = c.heroImage == null ? { type: "brand" as const, key: tpl.banner } : parseHeroImage(c.heroImage);
  const allCats = universes.flatMap((u) => [{ slug: u.slug, name: u.name, depth: 0 }, ...u.children.map((ch) => ({ slug: ch.slug, name: ch.name, depth: 1 }))]);
  const inCampaign = new Set([...c.productIds, ...c.selectionProductIds]);
  const selectionOnly = pv.selection;

  return (
    <>
      <AdminTitle
        title={c.title}
        description={<>{tpl.label} · {CAMPAIGN_KINDS[c.kind as keyof typeof CAMPAIGN_KINDS] ?? c.kind} · <Badge tone={st.tone}>{st.label}</Badge>{c.approvedAt ? ` · approuvée le ${formatDate(c.approvedAt, true)}` : ""}{c.sentAt ? ` · envoyée le ${formatDate(c.sentAt, true)}` : ""}</>}
        actions={<>
          <AdminForm action={duplicateCampaignAction} submit="Dupliquer" inline variant="outline"><input type="hidden" name="id" value={c.id} /></AdminForm>
          <Link href="/admin/newsletter/campagnes" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Toutes les campagnes</Link>
        </>}
      />
      {sp.cree && <Alert tone="success" title="Brouillon créé">Personnalisez le contenu, la bannière, les produits et les offres, prévisualisez, envoyez-vous un test, puis approuvez. Aucun e-mail n&apos;a été envoyé.</Alert>}
      {pv.removed > 0 && <Alert tone="warning">{pv.removed} produit(s) retiré(s) de l&apos;aperçu : dépubliés, supprimés ou épuisés depuis la préparation.</Alert>}
      {pv.droppedOffers > 0 && <Alert tone="warning">{pv.droppedOffers} offre(s) choisie(s) ne sont plus actives : elles n&apos;apparaissent plus dans l&apos;e-mail.</Alert>}

      <div className="my-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Destinataires éligibles" value={recipients.length} hint="Confirmés, thème accepté" />
        <Stat label="Envoyés" value={c.sentAt || stats.sent ? stats.sent : "—"} hint={stats.failed || stats.blocked ? `${stats.failed} échec(s), ${stats.blocked} bloqué(s)` : undefined} tone="green" />
        <Stat label="Délivrés" value={stats.sent ? stats.delivered : "—"} hint="Événements Resend" />
        <Stat label="Ouvertures" value={stats.sent ? `${stats.opened}${stats.openRate != null ? ` · ${stats.openRate} %` : ""}` : "—"} hint="Suivi d'ouverture Resend" tone="orange" />
        <Stat label="Clics" value={stats.sent ? `${stats.clicked}${stats.clickRate != null ? ` · ${stats.clickRate} %` : ""}` : "—"} hint="Suivi des clics Resend" tone="orange" />
        <Stat label="Désinscriptions" value={stats.sent ? stats.unsubscribed : "—"} hint={stats.bounced || stats.complained ? `${stats.bounced} rebond(s), ${stats.complained} plainte(s)` : undefined} tone="red" />
      </div>
      {stats.sent > 0 && !stats.tracked && <p className="-mt-3 mb-6 text-xs text-muted">Ouvertures et clics : aucune donnée reçue. Ils s&apos;affichent dès que le suivi d&apos;ouverture et de clics est activé sur le domaine dans Resend et que le webhook Resend est branché.</p>}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {editable ? (
            <>
              <Panel title="1. Contenu éditorial">
                <AdminForm action={updateCampaignAction} submit="Enregistrer le contenu">
                  <Hidden id={c.id} section="content" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Modèle (ordre des blocs)"><Select name="template" defaultValue={c.template}>{Object.entries(NEWSLETTER_TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select></Field>
                    <Field label="Nom interne"><Input name="title" defaultValue={c.title} required maxLength={120} /></Field>
                    <Field label="Objet"><Input name="subject" defaultValue={c.subject} required maxLength={120} /></Field>
                    <Field label="Pré-en-tête" hint="Affiché après l'objet dans la boîte de réception"><Input name="preheader" defaultValue={c.preheader ?? ""} maxLength={140} /></Field>
                    <Field label="Titre principal (bloc d'accroche)"><Input name="heroTitle" defaultValue={c.heroTitle ?? ""} maxLength={120} placeholder={tpl.heroTitle} /></Field>
                    <Field label="Libellé du bouton principal"><Input name="heroCtaLabel" defaultValue={c.heroCtaLabel ?? ""} maxLength={40} placeholder="Découvrir la boutique" /></Field>
                    <Field label="Texte d'accroche" className="sm:col-span-2"><Textarea name="heroText" defaultValue={c.heroText ?? c.intro ?? ""} className="min-h-20" maxLength={800} placeholder={tpl.heroText} /></Field>
                    <Field label="Titre du bloc Nouveautés et arrivages"><Input name="productsTitle" defaultValue={c.productsTitle ?? ""} maxLength={80} placeholder={tpl.productsTitle} /></Field>
                    <Field label="Titre du bloc Sélection du moment"><Input name="selectionTitle" defaultValue={c.selectionTitle ?? ""} maxLength={80} placeholder={tpl.selectionTitle} /></Field>
                    <Field label="Bloc final : titre"><Input name="closingTitle" defaultValue={c.closingTitle ?? ""} maxLength={120} placeholder={tpl.closingTitle} /></Field>
                    <Field label="Bloc final : texte"><Input name="closingText" defaultValue={c.closingText ?? ""} maxLength={500} placeholder={tpl.closingText} /></Field>
                  </div>
                </AdminForm>
              </Panel>

              <Panel title="2. Bannière">
                <AdminForm action={updateCampaignAction} submit="Enregistrer la bannière">
                  <Hidden id={c.id} section="banner" />
                  <fieldset className="space-y-3">
                    <legend className="sr-only">Type de bannière</legend>
                    <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="bannerMode" value="brand" defaultChecked={hero.type === "brand"} className="accent-orange-500" /> Visuel de marque QuickShipDeals</label>
                    <div className="grid gap-2 pl-6 sm:grid-cols-2">
                      {Object.entries(BRAND_BANNERS).map(([k, b]) => (
                        <label key={k} className="cursor-pointer overflow-hidden rounded-xl border border-line has-[:checked]:border-orange-500 has-[:checked]:ring-2 has-[:checked]:ring-orange-500/30">
                          <Image src={b.file} alt="" width={600} height={240} className="h-20 w-full object-cover" />
                          <span className="flex items-center gap-2 p-2 text-xs font-semibold"><input type="radio" name="brandBanner" value={k} defaultChecked={hero.type === "brand" ? hero.key === k : k === tpl.banner} className="accent-orange-500" />{b.label}</span>
                        </label>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="bannerMode" value="product" defaultChecked={hero.type === "product"} className="accent-orange-500" /> Photo d&apos;un produit de la campagne</label>
                    <div className="pl-6"><Select name="bannerProduct" defaultValue={hero.type === "product" ? hero.id : ""}><option value="">Choisir un produit…</option>{[...pv.products, ...selectionOnly].map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                    <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="bannerMode" value="url" defaultChecked={hero.type === "url"} className="accent-orange-500" /> Image hébergée (adresse https publique, 1200 × 480 px conseillé)</label>
                    <div className="pl-6"><Input name="bannerUrl" type="url" defaultValue={hero.type === "url" ? hero.url : ""} placeholder="https://…" /></div>
                    <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="bannerMode" value="none" defaultChecked={hero.type === "none"} className="accent-orange-500" /> Sans bannière</label>
                  </fieldset>
                </AdminForm>
              </Panel>

              <Panel title="3. Nouveautés et arrivages">
                <AdminForm action={updateCampaignAction} submit="Enregistrer les produits">
                  <Hidden id={c.id} section="products" />
                  {pv.products.length === 0 ? <p className="text-sm text-muted">Aucun produit : ajoutez-en depuis le catalogue (bloc 6) ou recalculez la sélection.</p> : (
                    <div className="space-y-2">{pv.products.map((p) => <Checkbox key={p.id} name="productIds" value={p.id} defaultChecked label={<ProductLabel p={p} />} />)}</div>
                  )}
                  <p className="text-xs text-muted">Décochez pour retirer un produit. Ordre d&apos;affichage = ordre de la liste.</p>
                </AdminForm>
                <AdminForm action={refreshCampaignAction} submit="Recalculer depuis le catalogue (sélection automatique)" variant="outline" className="mt-3"><input type="hidden" name="id" value={c.id} /></AdminForm>
              </Panel>

              <Panel title="4. Sélection du moment">
                <AdminForm action={updateCampaignAction} submit="Enregistrer la sélection">
                  <Hidden id={c.id} section="selection" />
                  <fieldset><legend className="mb-2 text-sm font-medium">Univers et catégories mis en avant (liens vers la boutique)</legend>
                    <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border border-line p-3 sm:grid-cols-2">
                      {allCats.map((cat) => <Checkbox key={cat.slug} name="selectionCategorySlugs" value={cat.slug} defaultChecked={c.selectionCategorySlugs.includes(cat.slug)} label={<span className={cat.depth ? "text-muted" : "font-semibold"}>{cat.depth ? "— " : ""}{cat.name}</span>} />)}
                    </div>
                  </fieldset>
                  <fieldset><legend className="mb-2 text-sm font-medium">Produits de la sélection</legend>
                    {selectionOnly.length === 0 ? <p className="text-sm text-muted">Aucun produit : ajoutez-en depuis le catalogue (bloc 6).</p> : <div className="space-y-2">{selectionOnly.map((p) => <Checkbox key={p.id} name="selectionProductIds" value={p.id} defaultChecked label={<ProductLabel p={p} />} />)}</div>}
                  </fieldset>
                </AdminForm>
              </Panel>

              <Panel title="5. Offres et avantages (réellement actives)">
                <p className="mb-3 rounded-xl border border-line p-3 text-sm" data-testid="offres-enregistrees">
                  <span className="font-medium">Actuellement dans l&apos;e-mail (enregistré) : </span>
                  {pv.offers.length === 0 ? <span className="text-muted">aucune offre. Seule la livraison générale est rappelée.</span> : pv.offers.map((o, i) => <span key={o.id}>{i ? ", " : ""}<strong className={o.code ? "font-mono" : undefined}>{o.code ?? o.title}</strong></span>)}
                </p>
                <AdminForm key={`offres-${c.updatedAt.toISOString()}`} action={updateCampaignAction} submit="Enregistrer les offres">
                  <Hidden id={c.id} section="offers" />
                  <p className="text-xs text-muted">Cochez uniquement les offres à mettre en avant, puis cliquez sur « Enregistrer les offres ». Une case décochée sans enregistrement ne change pas l&apos;e-mail ni le test.</p>
                  {offersAvail.promotions.length + offersAvail.coupons.length === 0 && <p className="text-sm text-muted">Aucune promotion ni aucun code actif en ce moment.</p>}
                  {offersAvail.promotions.length > 0 && <fieldset><legend className="mb-1 text-sm font-medium">Promotions en cours</legend><div className="space-y-1">{offersAvail.promotions.map((p) => <Checkbox key={p.id} name="promotionIds" value={p.id} defaultChecked={c.promotionIds.includes(p.id)} label={<span><strong>{p.badgeLabel || p.name}</strong> · {discountLabel(p.type, p.value)} · {p._count.products} produit(s){p.endsAt ? ` · jusqu'au ${formatDate(p.endsAt)}` : ""}</span>} />)}</div></fieldset>}
                  {offersAvail.coupons.length > 0 && <fieldset><legend className="mb-1 text-sm font-medium">Codes de réduction actifs</legend><div className="space-y-1">{offersAvail.coupons.map((k) => <Checkbox key={k.id} name="couponIds" value={k.id} defaultChecked={c.couponIds.includes(k.id)} label={<span><strong className="font-mono">{k.code}</strong> · {discountLabel(k.type, k.value)}{k.minSubtotalCents ? ` dès ${formatEuros(k.minSubtotalCents)}` : ""}{k.endsAt ? ` · jusqu'au ${formatDate(k.endsAt)}` : ""}{k.description ? ` · ${k.description}` : ""}</span>} />)}</div></fieldset>}
                  <p className="rounded-xl bg-surface p-3 text-xs text-muted">Livraison (lue dans les tarifs actifs, ajoutée automatiquement) : {pv.shipping ? <strong className="text-night-900">{formatEuros(pv.shipping.priceCents)}{pv.shipping.freeAboveCents != null ? `, offerte dès ${formatEuros(pv.shipping.freeAboveCents)}` : ""}</strong> : "aucun tarif actif, rien n'est affiché"}.</p>
                </AdminForm>
              </Panel>

              <Panel title="6. Ajouter des produits depuis le catalogue">
                <form method="get" className="flex flex-wrap items-end gap-2">
                  <Field label="Recherche (nom ou référence)"><Input name="q" defaultValue={sp.q ?? ""} placeholder="ex. lampe, sac, chien…" /></Field>
                  <Field label="Catégorie"><Select name="cat" defaultValue={sp.cat ?? ""}><option value="">Toutes</option>{allCats.map((cat) => <option key={cat.slug} value={cat.slug}>{cat.depth ? "— " : ""}{cat.name}</option>)}</Select></Field>
                  <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="promo" value="1" defaultChecked={sp.promo === "1"} className="accent-orange-500" /> En promotion</label>
                  <button type="submit" className="h-10 rounded-xl bg-night-900 px-4 text-sm font-semibold text-white">Rechercher</button>
                </form>
                {searching && (
                  <AdminForm action={addCampaignProductsAction} submit="Ajouter les produits cochés" className="mt-4">
                    <input type="hidden" name="id" value={c.id} />
                    <Field label="Ajouter au bloc"><Select name="target" defaultValue="products"><option value="products">Nouveautés et arrivages</option><option value="selection">Sélection du moment</option></Select></Field>
                    {found.length === 0 ? <p className="text-sm text-muted">Aucun produit promouvable (publié, disponible, avec photo) ne correspond.</p> : (
                      <div className="grid max-h-[28rem] gap-2 overflow-y-auto sm:grid-cols-2">{found.map((p) => <Checkbox key={p.id} name="add" value={p.id} disabled={inCampaign.has(p.id)} label={<span className={inCampaign.has(p.id) ? "opacity-50" : ""}><ProductLabel p={p} />{inCampaign.has(p.id) ? <span className="text-xs text-muted"> (déjà dans la campagne)</span> : null}</span>} />)}</div>
                    )}
                  </AdminForm>
                )}
              </Panel>

              <Panel title="7. E-mail de test">
                <AdminForm action={sendTestCampaignAction} submit="Envoyer un test" inline>
                  <input type="hidden" name="id" value={c.id} />
                  <Field label="Destinataire (votre adresse ou une adresse de test autorisée)"><Input name="to" type="email" defaultValue={staff.email} required /></Field>
                </AdminForm>
                <p className="mt-2 text-xs text-muted">Le test reprend exactement la version enregistrée (aperçu ci-contre) : offres incluses : {pv.offers.length ? pv.offers.map((o) => o.code ?? o.title).join(", ") : "aucune"}.</p>
                <p className="mt-1 text-xs text-muted">Objet préfixé [TEST], liens personnels factices, jamais envoyé aux abonnés. 10 tests par heure au maximum.{c.lastTestAt ? ` Dernier test : ${formatDate(c.lastTestAt, true)} à ${c.lastTestTo}.` : ""}</p>
              </Panel>

              <Panel title="8. Programmer">
                <AdminForm action={scheduleCampaignAction} submit="Enregistrer la date" inline>
                  <input type="hidden" name="id" value={c.id} />
                  <Field label="Date d'envoi (heure de Paris), vide = sans date"><Input name="scheduledAt" type="datetime-local" defaultValue={toParisLocal(c.scheduledAt)} /></Field>
                </AdminForm>
                <p className="mt-2 text-xs text-muted">Une campagne programmée part au plus tard 15 min après l&apos;heure prévue (tâche de maintenance), seulement si elle est approuvée ET si l&apos;envoi est activé.</p>
              </Panel>

              <Panel title="9. Validation et envoi">
                <div className="flex flex-wrap gap-2">
                  {c.status !== "approved" && <AdminForm action={approveCampaignAction} submit="Approuver après relecture" inline><input type="hidden" name="id" value={c.id} /></AdminForm>}
                  {recipients.length === 0 ? <p className="text-sm text-muted">Aucun abonné confirmé ne correspond : l&apos;envoi est bloqué tant que personne n&apos;a confirmé son inscription.</p> : <AdminForm action={sendCampaignAction} submit="Envoyer maintenant" inline variant="night" confirm={`Envoyer cette campagne à ${recipients.length} abonné(s) confirmé(s) ?`}><input type="hidden" name="id" value={c.id} /></AdminForm>}
                  <AdminForm action={cancelCampaignAction} submit="Annuler la campagne" inline variant="danger" confirm="Annuler cette campagne ?"><input type="hidden" name="id" value={c.id} /></AdminForm>
                </div>
                {!sending.enabled && <p className="mt-3 text-xs text-red-600">Envoi aux abonnés bloqué : {sending.reasons.join(" ")}</p>}
              </Panel>
            </>
          ) : (
            <Panel title="Campagne verrouillée">
              <p className="text-sm text-muted">Cette campagne est {st.label} : son contenu n&apos;est plus modifiable. Dupliquez-la pour la réutiliser.</p>
              {c.status === "sending" && <AdminForm action={sendCampaignAction} submit="Reprendre l'envoi interrompu" inline variant="night" className="mt-3" confirm="Reprendre l'envoi ? Les abonnés déjà servis ne recevront rien de plus."><input type="hidden" name="id" value={c.id} /></AdminForm>}
            </Panel>
          )}
        </div>

        <div className="space-y-6 2xl:sticky 2xl:top-4 2xl:self-start">
          <Panel title={`Aperçu · ${pv.subject}`}>
            <p className="mb-3 text-xs text-muted">Pré-en-tête : {c.preheader || "—"}</p>
            <div className="flex flex-wrap items-start gap-4">
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Ordinateur (640 px)</p>
                <div className="overflow-x-auto rounded-xl border border-line bg-surface"><iframe title="Aperçu ordinateur" srcDoc={pv.html} sandbox="" className="h-[1100px] w-[640px] bg-white" /></div>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Mobile (375 px)</p>
                <div className="rounded-[2rem] border-8 border-night-900 bg-night-900"><iframe title="Aperçu mobile" srcDoc={pv.html} sandbox="" className="h-[740px] w-[375px] rounded-[1.4rem] bg-white" /></div>
              </div>
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold">Version texte (clients sans HTML)</summary>
              <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3 text-xs">{pv.text}</pre>
            </details>
          </Panel>
        </div>
      </div>
    </>
  );
}
