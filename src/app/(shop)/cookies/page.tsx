import { CmsPage, cmsMetadata } from "@/components/shop/cms-page";
import Link from "next/link";
export const generateMetadata = () => cmsMetadata("cookies", "/cookies");
export default function Page() {
  return (
    <>
      <CmsPage pageKey="cookies" eyebrow="Informations légales" />
      <section className="container-page mt-8 max-w-3xl space-y-3" aria-labelledby="analytics-cookies">
        <h2 id="analytics-cookies" className="text-xl font-semibold">Mesure d’audience Google Analytics 4</h2>
        <p>Avec votre accord préalable, Google Analytics (Google) mesure la fréquentation des pages publiques et les interactions avec les produits. Les cookies _ga et _ga_* sont configurés pour une durée maximale de 180 jours. Les choix sont conservés pendant 180 jours ; vous pouvez les retirer à tout moment via « Gérer les cookies » en bas de page.</p>
        <p>Le tag ne reçoit pas les paramètres d’URL, données saisies dans les formulaires ou données de commande. Les fonctionnalités publicitaires et de personnalisation sont désactivées. Pour plus d’informations sur le traitement par Google, consultez <Link className="underline" href="https://policies.google.com/technologies/partner-sites?hl=fr">les règles de Google</Link>.</p>
      </section>
    </>
  );
}