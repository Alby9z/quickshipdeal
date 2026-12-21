import { Markdown } from "./markdown";

/**
 * Texte éditorial placé sous une liste de produits : explique la page aux visiteurs comme aux moteurs de recherche
 * (mots-clés, liens internes, questions fréquentes). Contenu en Markdown : « ## » pour le titre de section, « ### » pour les sous-titres.
 */
export function SeoSection({ id, children }: { id: string; children: string }) {
  return (
    <section id={id} className="container-page mt-16">
      <div className="max-w-3xl rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8 [&_.prose-qsd>h2:first-child]:mt-0">
        <Markdown>{children}</Markdown>
      </div>
    </section>
  );
}
