import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: () => ({ APP_ENV: "preview" }) }));
const { recipientAllowed } = await import("./client");

describe("recipientAllowed (préproduction)", () => {
  const list = "test+*@exemple.fr, recette@exemple.com";
  it("laisse tout passer en production", () => {
    expect(recipientAllowed("client@ailleurs.fr", undefined, "production", "production")).toBe(true);
  });
  it("n'autorise que les adresses de test en Preview", () => {
    expect(recipientAllowed("test+commande@exemple.fr", list, "preview", "preview")).toBe(true);
    expect(recipientAllowed("RECETTE@exemple.com", list, "preview", "preview")).toBe(true);
    expect(recipientAllowed("test@exemple.fr", list, "preview", "preview")).toBe(false);
    expect(recipientAllowed("client@ailleurs.fr", list, "preview", "preview")).toBe(false);
    expect(recipientAllowed("test+x@exemple.fr.evil.com", list, "preview", "preview")).toBe(false);
  });
  it("bloque tout en Preview sans liste", () => {
    expect(recipientAllowed("test+commande@exemple.fr", undefined, "preview", "preview")).toBe(false);
  });
});
