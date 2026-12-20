/**
 * Signature des appels AliExpress Open Platform (sign_method = sha256) :
 * HMAC-SHA256(App Secret, [chemin API pour les appels système] + paramètres triés « clé + valeur »),
 * en hexadécimal majuscule. Les paramètres vides et `sign` ne sont pas signés.
 * Fonction pure (le HMAC est injecté) : testable sans clé réelle.
 */
export function aeSignBase(params: Record<string, string>, apiPath = "") {
  return (
    apiPath +
    Object.keys(params)
      .filter((k) => k !== "sign" && params[k] !== undefined && params[k] !== "")
      .sort()
      .map((k) => k + params[k])
      .join("")
  );
}

export function aeSign(secret: string, params: Record<string, string>, apiPath: string, hmacHex: (secret: string, text: string) => string) {
  return hmacHex(secret, aeSignBase(params, apiPath)).toUpperCase();
}
