/**
 * Hébergeur d'exécution. SITE_ID est fourni par Netlify à toutes les fonctions ; Vercel ne le définit pas.
 */
export function onNetlify(env: Record<string, string | undefined> = process.env) {
  return Boolean(env.NETLIFY || env.SITE_ID) && !env.VERCEL;
}

/**
 * En-têtes donnant l'adresse IP réelle du visiteur, par ordre de confiance. Sur Netlify, seul
 * x-nf-client-connection-ip est écrit par la plateforme : x-forwarded-for peut être préparé par le client,
 * ce qui permettrait de contourner la limitation de débit. Ailleurs, on ne lit pas l'en-tête Netlify.
 */
export function clientIpHeaders(env: Record<string, string | undefined> = process.env) {
  return onNetlify(env) ? ["x-nf-client-connection-ip"] : ["x-forwarded-for", "x-real-ip"];
}
