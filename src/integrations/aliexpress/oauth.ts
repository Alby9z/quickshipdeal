import { siteUrl } from "@/lib/env";

/** Cookie httpOnly portant l'état OAuth (protection CSRF) pendant l'autorisation AliExpress. */
export const AE_STATE_COOKIE = "qsd_ae_oauth";
export const AE_OAUTH_PATH = "/api/admin/fournisseurs/aliexpress";
/** Adresse de retour à déclarer telle quelle dans la console développeur AliExpress (Callback URL). */
export const aeRedirectUri = () => `${siteUrl()}${AE_OAUTH_PATH}/retour`;
