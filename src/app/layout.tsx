import type { Metadata, Viewport } from "next";
import "./globals.css";
import { siteUrl } from "@/lib/env";
import { OG_IMAGE } from "@/modules/seo/og";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "QuickShipDeals — Boutique en ligne", template: "%s | QuickShipDeals" },
  description: "QuickShipDeals, boutique en ligne de vente à distance sur catalogue général. Paiement sécurisé et suivi de livraison.",
  applicationName: "QuickShipDeals",
  openGraph: { type: "website", siteName: "QuickShipDeals", locale: "fr_FR", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  icons: { icon: "/favicon.ico", apple: "/logo.png" },
  // Balise de validation du site pour Google Merchant Center / Search Console (valeur fournie par Google).
  ...(process.env.GOOGLE_SITE_VERIFICATION?.trim() ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION.trim() } } : {}),
  // En production, aucune balise robots globale : indexable par défaut. Sinon la page 404 recevait deux
  // balises contradictoires (« noindex » ajoutée par Next.js + « index, follow » héritée d'ici).
  ...(process.env.APP_ENV === "production" ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { themeColor: "#0b1b3f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      {/* Certaines extensions de navigateur (CJ Dropshipping, Grammarly…) ajoutent des attributs à <body> avant React.
          N'ignore que les attributs de cette balise : les vraies erreurs du contenu restent signalées. */}
      <body className="min-h-dvh" suppressHydrationWarning>
        <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Aller au contenu</a>
        {children}
      </body>
    </html>
  );
}
