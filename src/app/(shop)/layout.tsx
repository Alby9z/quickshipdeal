import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import "@/components/flight/flight.css";
import "@/components/flight/voyage.css";
import "@/components/flight/rayons.css";
import { Passage } from "@/components/flight/passage";
import { Header } from "@/components/layout/header";
import { AnnouncementTicker } from "@/components/layout/announcement-ticker";
import { Footer } from "@/components/layout/footer";
import { CookieConsent } from "@/components/layout/cookie-consent";
import { JsonLd, organizationJsonLd } from "@/modules/seo/jsonld";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={await organizationJsonLd()} />
      <AnnouncementTicker />
      <Header />
      <main id="contenu">{children}</main>
      <Footer />
      <CookieConsent />
      <Passage />
    </>
  );
}
