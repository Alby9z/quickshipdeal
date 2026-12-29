import { afterEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, isEncrypted } from "./secret-box";

const saved = { ...process.env };
afterEach(() => {
  process.env.TOKEN_ENCRYPTION_KEY = saved.TOKEN_ENCRYPTION_KEY ?? "";
  process.env.BETTER_AUTH_SECRET = saved.BETTER_AUTH_SECRET ?? "";
});

describe("secret-box", () => {
  it("chiffre (IV aléatoire) et déchiffre", () => {
    process.env.TOKEN_ENCRYPTION_KEY = "une-cle-de-test-suffisamment-longue";
    const a = encryptSecret("jeton-123");
    const b = encryptSecret("jeton-123");
    expect(isEncrypted(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(a).not.toContain("jeton-123");
    expect(decryptSecret(a)).toBe("jeton-123");
  });

  it("laisse passer une ancienne valeur en clair", () => {
    expect(decryptSecret("ancien-jeton")).toBe("ancien-jeton");
  });

  it("refuse une valeur chiffrée avec une autre clé ou modifiée", () => {
    process.env.TOKEN_ENCRYPTION_KEY = "premiere-cle-de-test-assez-longue";
    const v = encryptSecret("jeton");
    process.env.TOKEN_ENCRYPTION_KEY = "seconde-cle-de-test-assez-longue";
    expect(() => decryptSecret(v)).toThrow();
    process.env.TOKEN_ENCRYPTION_KEY = "premiere-cle-de-test-assez-longue";
    const tampered = v.slice(0, -2) + (v.at(-2) === "A" ? "B" : "A") + v.slice(-1);
    expect(() => decryptSecret(tampered)).toThrow();
  });
});
