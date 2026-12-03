import ReactMarkdown from "react-markdown";

/* eslint-disable @next/next/no-img-element -- Images externes intégrées au contenu Markdown */
/** Rendu Markdown sûr : le HTML brut est ignoré (pas de rehype-raw), les liens externes sont isolés. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-qsd">
      <ReactMarkdown
        skipHtml
        components={{
          a: ({ href, children }) => {
            const external = href?.startsWith("http");
            return <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
          },
          img: ({ src, alt }) => (typeof src === "string" && src.startsWith("https://") ? <img src={src} alt={alt ?? ""} loading="lazy" className="my-4 rounded-xl" /> : null),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
