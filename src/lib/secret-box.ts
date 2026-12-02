import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Chiffrement des secrets stockés en base (jetons d'intégration), AES-256-GCM.
 *
 * Clé : TOKEN_ENCRYPTION_KEY si elle est définie (32 octets aléatoires ou plus, en base64 ou en clair),
 * sinon dérivée (HKDF-SHA256) de BETTER_AUTH_SECRET. La clé n'est jamais stockée en base.
 * Format : « enc:v1:<iv>.<tag>.<chiffré> » (base64url). Une valeur sans ce préfixe est un ancien
 * jeton en clair : elle reste lisible (compatibilité) et est rechiffrée à la prochaine lecture.
 */
const PREFIX = "enc:v1:";

function keyMaterial() {
  const dedicated = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  const secret = dedicated || process.env.BETTER_AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) return { secret, label: dedicated ? "token-encryption-key" : "better-auth-secret" };
  // Développement et tests sans secret : clé locale fixe (aucune donnée réelle). Jamais en production.
  if (process.env.APP_ENV !== "production" && process.env.VERCEL_ENV !== "production" && process.env.VERCEL_ENV !== "preview") {
    return { secret: "qsd-local-development-only-key", label: "local" };
  }
  throw new Error("Clé de chiffrement absente (TOKEN_ENCRYPTION_KEY ou BETTER_AUTH_SECRET).");
}

function key() {
  const { secret, label } = keyMaterial();
  return Buffer.from(hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("quickshipdeals", "utf8"), Buffer.from(`integration-token:v1:${label}`, "utf8"), 32));
}

export function isEncrypted(value: string) {
  return value.startsWith(PREFIX);
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${PREFIX}${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

/** Déchiffre une valeur ; une valeur en clair (ancien format) est renvoyée telle quelle. Lève une erreur si la clé ne correspond pas. */
export function decryptSecret(value: string) {
  if (!isEncrypted(value)) return value;
  const [iv, tag, data] = value.slice(PREFIX.length).split(".");
  if (!iv || !tag || !data) throw new Error("Secret chiffré illisible");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
