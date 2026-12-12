import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { DIAGNOSTIC_KEY_SHA256, diagnosticAllowed } from "@/lib/diagnostic-auth";
import { db } from "@/lib/db";
import { env, integrationStatus } from "@/lib/env";
import { previewWebhookInfo, storePreviewWebhook, webhookSecret } from "@/lib/preview-webhook-secrets";
import { resolveDatabaseUrls, databaseName, neonEndpoint, productionEndpoints } from "@/lib/db-url";
import { stripeClient } from "@/integrations/stripe/client";
import { resendClient, recipientAllowed } from "@/integrations/resend/client";
import { cjRequest, cjTokenInfo, CjApiError } from "@/integrations/cj/client";
import { fetchCjCategories, getCjProduct, searchCjProducts } from "@/integrations/cj/catalog";
import { audit } from "@/modules/audit/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { importCjProduct } from "@/modules/suppliers/cj-import";
import { cheapestFreightToFrance, recordFreight } from "@/modules/suppliers/cj-curated-import";
import { syncCjProducts } from "@/modules/suppliers/cj-sync";
import { refreshUsdToEurRate } from "@/modules/suppliers/fx-rate";
import { buildCjOrderBody, resolveCjLines } from "@/modules/suppliers/cj-orders";
import { syncCjTracking } from "@/modules/suppliers/cj-tracking";
import { emailDiagnostics, sendTestEmails } from "@/modules/emails/diagnostics";
import { retryPendingEmails } from "@/modules/emails/service";
import { requestRefund } from "@/modules/payments/refunds";
import { operationalAlerts, reconcilePendingOrders } from "@/modules/maintenance/service";
import { randomBytes, randomUUID } from "node:crypto";
import { Webhook } from "svix";
import { POST as stripeWebhookRoute } from "@/app/api/webhooks/stripe/route";
import { POST as resendWebhookRoute } from "@/app/api/webhooks/resend/route";

/**
 * Recette technique (préproduction) — réservée aux déploiements Preview, base de Preview isolée,
 * clé de diagnostic dans l'en-tête x-diagnostic-key. Ne renvoie JAMAIS la valeur d'un secret.
 *
 * Garde-fous :
 * - Stripe : refuse toute action si la clé n'est pas une clé de TEST (sk_test_ / rk_test_) ;
 * - CJ : lecture du catalogue, import en BROUILLON dans la base de Preview, simulation de commande
 *   SANS appel à createOrder (aucune commande CJ, réelle ou bac à sable) ;
 * - e-mails : uniquement vers les adresses de EMAIL_TEST_ALLOWLIST.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
const err = (e: unknown) => (e instanceof CjApiError ? { code: e.code ?? null, message: e.message } : { message: (e as Error).message });

/**
 * Secret de signature local de la Preview (les Preview sont protégées par l'authentification Vercel :
 * Stripe et Resend ne peuvent pas les joindre). Les événements RÉELS lus via l'API Stripe/Resend sont
 * signés avec ce secret puis passés au vrai gestionnaire de webhook (vérification de signature comprise).
 */
async function relaySecret(provider: "stripe" | "resend") {
  const existing = await webhookSecret(provider);
  if (existing) return existing;
  const secret = provider === "stripe" ? `whsec_${randomBytes(24).toString("hex")}` : `whsec_${randomBytes(24).toString("base64")}`;
  await storePreviewWebhook(provider, { endpointId: "relais-local", url: "en processus", secret });
  return secret;
}

/** Nature d'une valeur sans la révéler : préfixe connu et longueur seulement. */
function describe(name: string, v: string | undefined) {
  if (!v) return { present: false };
  const known = ["sk_test_", "sk_live_", "rk_test_", "rk_live_", "pk_test_", "pk_live_", "whsec_", "re_", "postgres://", "postgresql://", "https://", "http://"];
  const prefix = known.find((p) => v.startsWith(p)) ?? null;
  const out: Record<string, unknown> = { present: true, length: v.length, prefix };
  if (name === "CJ_API_KEY") out.format = /^CJ\d+@api@[0-9a-f]{20,}$/i.test(v) ? "CJxxxx@api@… (v2)" : "format inattendu";
  if (name === "EMAIL_FROM" || name === "EMAIL_REPLY_TO") out.value = v; // adresse publique, pas un secret
  if (name === "EMAIL_TEST_ALLOWLIST") out.patterns = v.split(",").length;
  return out;
}

const ENV_VARS = [
  "APP_ENV", "NEXT_PUBLIC_SITE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "TOKEN_ENCRYPTION_KEY", "DB_ROLES_SECRET",
  "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "EMAIL_FROM", "EMAIL_REPLY_TO", "EMAIL_TEST_ALLOWLIST",
  "CJ_API_KEY", "CJ_API_EMAIL", "API_V1_TOKEN", "MARKETING_FEED_TOKEN", "REDIS_URL",
  "S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL", "TRACK17_API_KEY", "AFTERSHIP_API_KEY", "SENTRY_DSN",
] as const;

function stripeIsTest() {
  const k = env().STRIPE_SECRET_KEY ?? "";
  return k.startsWith("sk_test_") || k.startsWith("rk_test_");
}

const STRIPE_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired",
  "payment_intent.payment_failed", "charge.refunded", "refund.created", "refund.updated",
  "charge.dispute.created", "charge.dispute.updated", "charge.dispute.closed",
];

async function orderByNumber(number: string | null) {
  if (!number) throw new Error("Paramètre number manquant.");
  const o = await db.order.findUnique({ where: { number }, include: { items: true, payments: true, refunds: true, invoices: true, events: { orderBy: { createdAt: "asc" } }, shipments: true } });
  if (!o) throw new Error(`Commande ${number} introuvable.`);
  return o;
}

export async function GET(req: Request) {
  if (!diagnosticAllowed(req, DIAGNOSTIC_KEY_SHA256)) return new NextResponse("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  const action = params.get("action") ?? "env";
  try {
    switch (action) {
      // ─────────── Variables et isolation ───────────
      case "env": {
        const vars = Object.fromEntries(ENV_VARS.map((k) => [k, describe(k, process.env[k]?.trim() || undefined)]));
        const db_ = resolveDatabaseUrls();
        const prod = productionEndpoints();
        return json({
          ok: true,
          vercelEnv: process.env.VERCEL_ENV ?? null,
          branchUrl: process.env.VERCEL_BRANCH_URL ?? null,
          commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
          database: { name: databaseName(db_.runtime ?? db_.owner), endpoint: neonEndpoint(db_.runtime ?? db_.owner), isolatedPreview: db_.isolatedPreview, pointsToProduction: prod.includes(neonEndpoint(db_.runtime ?? db_.owner) ?? "") },
          integrations: integrationStatus(),
          previewWebhooks: { stripe: Boolean(await webhookSecret("stripe")), resend: Boolean(await webhookSecret("resend")) },
          vars,
        });
      }

      // ─────────── Données de recette dans la base de Preview ───────────
      case "seed": {
        const out: Record<string, unknown> = {};
        let supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null } });
        if (!supplier) {
          supplier = await db.supplier.create({ data: { name: "CJdropshipping", type: "CJDROPSHIPPING", isEnabled: true, website: "https://cjdropshipping.com", shipsFromCountry: "CN", processingDaysMin: 1, processingDaysMax: 3, shippingDaysMin: 7, shippingDaysMax: 15, marginRuleType: "percent", marginRuleValue: 15_000, notes: "Fournisseur de recette (Preview)." } });
          out.supplier = "créé";
        } else out.supplier = "existant";
        out.fx = await refreshUsdToEurRate({ force: true });
        if (!(await db.shippingRate.findFirst({ where: { countries: { has: "FR" } } }))) {
          await db.shippingRate.create({ data: { name: "Livraison standard suivie (France)", countries: ["FR"], priceCents: 490, freeAboveCents: 4900, minDays: 8, maxDays: 18, isActive: true } });
          out.shipping = "tarif France 4,90 €, offert dès 49 € (créé)";
        } else out.shipping = "existant";
        const tax = await getSetting("tax");
        if (tax.vatMode === "UNCONFIGURED") {
          // Base de Preview uniquement : TVA 20 % (choix de l'exploitant du 02/12) pour tester factures et prix TTC.
          const business = await getSetting("business");
          await setSetting("business", { ...business, vatNumber: business.vatNumber || "FR55981011810" });
          await setSetting("tax", { ...tax, vatMode: "STANDARD" });
          out.tax = "STANDARD 20 % (Preview)";
        } else out.tax = tax.vatMode;
        await audit({ action: "recette.seed", entityType: "Supplier", entityId: supplier.id, changes: out as never });
        return json({ ok: true, supplierId: supplier.id, ...out });
      }

      // ─────────── CJ Dropshipping ───────────
      case "cj": {
        const steps: Record<string, unknown> = {};
        const probe = async (label: string, fn: () => Promise<unknown>) => {
          const t = Date.now();
          try {
            const data = await fn();
            steps[label] = { ok: true, ms: Date.now() - t, data };
          } catch (e) {
            steps[label] = { ok: false, ms: Date.now() - t, error: err(e) };
          }
        };
        await probe("categories", async () => {
          const cats = await fetchCjCategories();
          return { level1: cats.filter((c) => c.level === 1).length, level3: cats.filter((c) => c.level === 3).length };
        });
        await probe("token", async () => {
          const t = await cjTokenInfo();
          return { accountId: t?.accountId ?? null, expiresAt: t?.accessTokenExpiresAt ?? null };
        });
        const kw = params.get("q") ?? "phone holder";
        let pid: string | null = params.get("pid");
        await probe("search", async () => {
          const r = await searchCjProducts({ keyWord: kw, page: 1, size: 10 });
          pid ??= r.items.find((p) => p.image && (p.inventory ?? 0) > 50)?.pid ?? r.items[0]?.pid ?? null;
          return { keyword: kw, total: r.total, sample: r.items.slice(0, 3).map((p) => ({ pid: p.pid, priceUsdCents: p.priceUsdCents, inventory: p.inventory })) };
        });
        let vid: string | null = null;
        if (pid) {
          await probe("detailWithStock", async () => {
            const d = await getCjProduct(pid!, { stock: true });
            vid = d.variants[0]?.vid ?? null;
            return { pid: d.pid, sku: d.sku, images: d.images.length, descriptionChars: d.description?.length ?? 0, weightGrams: d.weightGrams, priceUsdCents: d.priceUsdCents, variantCount: d.variants.length, variants: d.variants.slice(0, 4).map((v) => ({ vid: v.vid, sku: v.sku, options: v.options, priceUsdCents: v.priceUsdCents, inventory: v.inventory, image: Boolean(v.image) })) };
          });
        }
        if (vid) {
          await probe("freightToFR", () => cjRequest("/logistic/freightCalculate", { method: "POST", body: { startCountryCode: "CN", endCountryCode: "FR", products: [{ vid, quantity: 1 }] } }).then((o) => (o as { logisticName: string; logisticPrice: number; logisticAging: string }[]).slice(0, 6).map((x) => `${x.logisticName} ${x.logisticPrice} USD ${x.logisticAging} j`)));
        }
        // Droits « commandes » et « logistique » du compte, en lecture seule.
        await probe("ordersReadPermission", () => cjRequest<{ total?: number }>("/shopping/order/list", { query: { pageNum: 1, pageSize: 1 } }).then((d) => ({ totalOrders: (d as { total?: number })?.total ?? null })));
        await probe("trackingPermission", () => cjRequest("/logistic/trackInfo", { query: { trackNumber: "RECETTE0000000" } }).then((d) => ({ answered: true, sample: JSON.stringify(d).slice(0, 120) })));
        await probe("balanceReadPermission", () => cjRequest<{ amount?: number }>("/shopping/pay/getBalance").then((d) => ({ answered: true, hasAmountField: d != null && typeof d === "object" && "amount" in (d as object) })));
        await probe("fx", () => refreshUsdToEurRate({ force: true }));
        const cj = await getSetting("cj");
        return json({ ok: true, orderMode: cj.orderMode, usdToEurRate: cj.usdToEurRate, rateSource: cj.rateSource, steps });
      }

      case "cj-import": {
        const supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null } });
        if (!supplier) throw new Error("Lancer d'abord action=seed.");
        const pid = params.get("pid");
        if (!pid) throw new Error("Paramètre pid manquant.");
        const detail = await getCjProduct(pid, { stock: true });
        const r = await importCjProduct(supplier.id, pid, undefined, detail);
        const heaviest = [...detail.variants].sort((a, b) => (b.weightGrams ?? 0) - (a.weightGrams ?? 0))[0];
        const freight = heaviest ? await cheapestFreightToFrance(heaviest.vid) : null;
        const rate = (await getSetting("cj")).usdToEurRate ?? 0.92;
        if (freight) await recordFreight(r.productId, Math.round(freight.usdCents * rate), freight.logisticName);
        const p = await db.product.findUniqueOrThrow({ where: { id: r.productId }, include: { images: true, variants: true, supplierProducts: true, categories: { include: { category: { select: { slug: true } } } } } });
        await audit({ action: "recette.cj_import", entityType: "Product", entityId: p.id, changes: { pid, status: p.status } });
        return json({
          ok: true,
          product: { id: p.id, slug: p.slug, status: p.status, name: p.name, sku: p.sku, priceCents: p.priceCents, costPriceCents: p.costPriceCents, vatRateBps: p.vatRateBps, availability: p.availability, images: p.images.length, descriptionChars: p.description?.length ?? 0, category: p.categories.map((c) => c.category.slug), supplierReference: p.supplierReference },
          variants: p.variants.map((v) => ({ sku: v.sku, name: v.name, options: v.options, priceCents: v.priceCents, costPriceCents: v.costPriceCents, availability: v.availability })),
          supplierProducts: p.supplierProducts.map((s) => ({ externalProductId: s.externalProductId, externalId: s.externalId, externalSku: s.externalSku, costPriceCents: s.costPriceCents, stockQuantity: s.stockQuantity, freightCents: (s as { freightCents?: number | null }).freightCents ?? null })),
          freight,
          usdToEurRate: rate,
        });
      }

      case "cj-sync": {
        // Synchronisation réelle prix/stock/disponibilité des produits CJ de la base de Preview.
        const r = await syncCjProducts({ limit: Number(params.get("limit") ?? 5), budgetMs: 120_000 });
        return json({ ok: true, result: r });
      }

      case "publish-test": {
        // Base de Preview uniquement : rend un produit de recette achetable pour le parcours de paiement.
        const id = params.get("productId");
        if (!id) throw new Error("Paramètre productId manquant.");
        const p = await db.product.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date() }, select: { id: true, slug: true, status: true, priceCents: true } });
        await audit({ action: "recette.publish_test", entityType: "Product", entityId: id, changes: { status: "PUBLISHED" } });
        return json({ ok: true, product: p });
      }

      case "cj-dryrun": {
        // Simulation de transmission : lignes CJ, transporteur, corps de requête. createOrderV2 n'est PAS appelé.
        const o = await orderByNumber(params.get("number"));
        const supplier = await db.supplier.findFirstOrThrow({ where: { type: "CJDROPSHIPPING", deletedAt: null } });
        const { lines, unresolved } = await resolveCjLines(supplier, o.items);
        const { fromCountryCode, orderMode } = await getSetting("cj");
        const country = (o.shippingAddress as { country?: string } | null)?.country ?? "FR";
        const options = lines.length
          ? await cjRequest<{ logisticName: string; logisticPrice: number; logisticAging?: string }[]>("/logistic/freightCalculate", { method: "POST", body: { startCountryCode: fromCountryCode, endCountryCode: country, products: lines.map((l) => ({ vid: l.vid, quantity: l.item.quantity })) } })
          : [];
        const best = [...(options ?? [])].sort((a, b) => Number(a.logisticPrice) - Number(b.logisticPrice))[0];
        const body = lines.length && best ? buildCjOrderBody(o, lines, { mode: "sandbox", logisticName: best.logisticName, fromCountryCode }) : null;
        // Données personnelles masquées dans la réponse.
        const masked = body ? { ...body, email: "***", shippingCustomerName: "***", shippingPhone: body.shippingPhone ? "***" : undefined, shippingAddress: "***", shippingAddress2: body.shippingAddress2 ? "***" : undefined } : null;
        return json({ ok: true, orderMode, isTest: o.isTest, sentToCj: false, lines: lines.map((l) => ({ sku: l.item.sku, vid: l.vid, qty: l.item.quantity })), unresolved: unresolved.map((i) => i.sku), cheapestLogistic: best ?? null, body: masked });
      }

      // ─────────── Stripe (mode test uniquement) ───────────
      case "stripe": {
        const s = stripeClient();
        if (!s) throw new Error("STRIPE_SECRET_KEY absente sur cet environnement.");
        if (!stripeIsTest()) return json({ ok: false, error: "Clé Stripe de PRODUCTION sur cette Preview : recette refusée." }, 409);
        const account = await s.accounts.retrieveCurrent();
        const endpoints = await s.webhookEndpoints.list({ limit: 50 });
        return json({
          ok: true,
          mode: "test",
          account: { id: account.id, country: account.country, defaultCurrency: account.default_currency, chargesEnabled: account.charges_enabled, payoutsEnabled: account.payouts_enabled, detailsSubmitted: account.details_submitted, businessName: account.business_profile?.name ?? account.settings?.dashboard?.display_name ?? null },
          publishableKeyIsTest: (env().NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").startsWith("pk_test_"),
          webhookEndpoints: endpoints.data.map((e) => ({ id: e.id, url: e.url, status: e.status, events: e.enabled_events.length, apiVersion: e.api_version })),
          previewWebhook: await previewWebhookInfo("stripe"),
        });
      }

      case "stripe-relay": {
        // Rejoue les événements Stripe (mode test) des N dernières minutes dans le vrai gestionnaire signé.
        const st = stripeClient();
        if (!st || !stripeIsTest()) return json({ ok: false, error: "Clé Stripe de test requise." }, 409);
        const secret = await relaySecret("stripe");
        const since = Math.floor(Date.now() / 1000) - Number(params.get("minutes") ?? 60) * 60;
        const events = await st.events.list({ created: { gte: since }, types: STRIPE_EVENTS as string[], limit: 100 });
        const tamper = params.get("tamper") === "1";
        const out = [];
        for (const ev of [...events.data].reverse()) {
          const payload = JSON.stringify(ev);
          const header = st.webhooks.generateTestHeaderString({ payload, secret: tamper ? `${secret}x` : secret });
          const res = await stripeWebhookRoute(new Request("https://preview.local/api/webhooks/stripe", { method: "POST", headers: { "stripe-signature": header, "content-type": "application/json" }, body: payload }));
          out.push({ id: ev.id, type: ev.type, livemode: ev.livemode, status: res.status, body: await res.json() });
        }
        return json({ ok: true, count: out.length, events: out });
      }

      case "refund": {
        if (!stripeIsTest()) return json({ ok: false, error: "Remboursement de recette refusé : clé Stripe non test." }, 409);
        const o = await orderByNumber(params.get("number"));
        if (!o.isTest) return json({ ok: false, error: "Seules les commandes de test peuvent être remboursées ici." }, 409);
        const amount = Number(params.get("amount") ?? o.totalCents - o.refundedCents);
        // Remboursement demandé au nom d'un administrateur de la base de Preview (journal d'audit).
        const admin = await db.userRole.findFirst({ where: { role: { key: { in: ["super_admin", "admin"] } } }, select: { userId: true } });
        if (!admin) throw new Error("Aucun administrateur dans la base de Preview.");
        const r = await requestRefund({ orderId: o.id, amountCents: amount, reason: "Recette : remboursement de test", actorId: admin.userId });
        return json({ ok: true, refund: { id: r.id, amountCents: r.amountCents, status: r.status } });
      }

      // ─────────── Resend ───────────
      case "resend": {
        const diag = await emailDiagnostics();
        const c = resendClient();
        let webhooks: unknown = null;
        if (c) {
          const list = await c.webhooks.list();
          webhooks = list.error ? { error: `${list.error.name}: ${list.error.message}` } : list.data?.data.map((w) => ({ id: w.id, endpoint: w.endpoint, status: (w as { status?: string }).status ?? null, events: (w as { events?: string[] }).events ?? null }));
        }
        return json({ ok: true, diag, webhooks, previewWebhook: await previewWebhookInfo("resend") });
      }

      case "resend-relay": {
        // Pour chaque e-mail envoyé récemment : dernier statut réel chez Resend → événement signé (Svix) → vrai gestionnaire.
        const c = resendClient();
        if (!c) throw new Error("RESEND_API_KEY absente sur cet environnement.");
        const secret = await relaySecret("resend");
        const wh = new Webhook(secret);
        const since = new Date(Date.now() - Number(params.get("hours") ?? 6) * 3600_000);
        const logs = await db.emailLog.findMany({ where: { resendId: { not: null }, createdAt: { gte: since } }, select: { id: true, type: true, resendId: true, status: true } });
        const out = [];
        for (const l of logs) {
          const g = await c.emails.get(l.resendId!);
          if (g.error || !g.data) {
            out.push({ type: l.type, error: g.error?.message });
            continue;
          }
          const evt = { type: `email.${g.data.last_event}`, created_at: new Date().toISOString(), data: { email_id: g.data.id, from: g.data.from, to: g.data.to, subject: g.data.subject } };
          const body = JSON.stringify(evt);
          const id = `msg_${randomUUID()}`;
          const ts = new Date();
          const res = await resendWebhookRoute(new Request("https://preview.local/api/webhooks/resend", { method: "POST", headers: { "svix-id": id, "svix-timestamp": String(Math.floor(ts.getTime() / 1000)), "svix-signature": wh.sign(id, ts, body), "content-type": "application/json" }, body }));
          const after = await db.emailLog.findUnique({ where: { id: l.id }, select: { status: true } });
          out.push({ type: l.type, lastEvent: g.data.last_event, before: l.status, after: after?.status, http: res.status });
        }
        return json({ ok: true, count: out.length, emails: out });
      }

      case "emails": {
        const to = params.get("to") ?? "";
        if (!recipientAllowed(to, env().EMAIL_TEST_ALLOWLIST)) return json({ ok: false, error: "Adresse hors EMAIL_TEST_ALLOWLIST." }, 400);
        return json({ ok: true, results: await sendTestEmails(to) });
      }

      // ─────────── Journaux et automatisations ───────────
      case "log": {
        const since = new Date(Date.now() - Number(params.get("hours") ?? 24) * 3600_000);
        const [emails, events, orders] = await Promise.all([
          db.emailLog.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, select: { type: true, to: true, status: true, attempts: true, error: true, resendId: true, createdAt: true, updatedAt: true, relatedOrderId: true } }),
          db.processedWebhookEvent.findMany({ where: { processedAt: { gte: since } }, orderBy: { processedAt: "asc" }, select: { id: true, provider: true, type: true, processedAt: true } }),
          db.order.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, select: { number: true, status: true, paymentStatus: true, isTest: true, totalCents: true, refundedCents: true, email: true } }),
        ]);
        const mask = (e: string) => e.replace(/^(.{3}).*(@.*)$/, "$1…$2");
        return json({ ok: true, emails: emails.map((e) => ({ ...e, to: mask(e.to), resendId: Boolean(e.resendId) })), webhookEvents: events, orders: orders.map((o) => ({ ...o, email: mask(o.email) })) });
      }

      case "order": {
        const o = await orderByNumber(params.get("number"));
        const emails = await db.emailLog.findMany({ where: { relatedOrderId: o.id }, orderBy: { createdAt: "asc" }, select: { type: true, status: true, attempts: true, error: true } });
        return json({
          ok: true,
          order: { number: o.number, status: o.status, paymentStatus: o.paymentStatus, isTest: o.isTest, totalCents: o.totalCents, shippingCents: o.shippingCents, refundedCents: o.refundedCents, paidAt: o.paidAt, stripeSession: Boolean(o.stripeCheckoutSessionId), stripePaymentIntent: Boolean(o.stripePaymentIntentId) },
          items: o.items.map((i) => ({ sku: i.sku, qty: i.quantity, supplierOrderRef: i.supplierOrderRef, supplierStatus: (i as { supplierStatus?: string | null }).supplierStatus ?? null })),
          payments: o.payments.map((p) => ({ status: p.status, amountCents: p.amountCents, method: p.paymentMethodType })),
          refunds: o.refunds.map((r) => ({ status: r.status, amountCents: r.amountCents, stripe: Boolean(r.stripeRefundId) })),
          invoices: o.invoices.map((i) => ({ number: i.number, kind: i.kind, totalCents: (i as { totalCents?: number }).totalCents ?? null })),
          events: o.events.map((e) => `${e.fromStatus ?? "—"} → ${e.toStatus}${e.message ? ` (${e.message})` : ""}`),
          emails,
        });
      }

      case "maintenance": {
        const results: Record<string, unknown> = {};
        for (const [name, fn] of [
          ["reconcilePendingOrders", () => reconcilePendingOrders()],
          ["syncCjTracking", () => syncCjTracking()],
          ["operationalAlerts", () => operationalAlerts()],
          ["retryPendingEmails", () => retryPendingEmails()],
        ] as const) {
          try {
            results[name] = await fn();
          } catch (e) {
            results[name] = { error: err(e) };
          }
        }
        return json({ ok: true, results });
      }

      default:
        return json({ ok: false, error: `Action inconnue : ${action}` }, 400);
    }
  } catch (e) {
    return json({ ok: false, action, error: err(e) }, 500);
  }
}
