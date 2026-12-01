import { describe, expect, it } from "vitest";
import { senderDomain } from "./diagnostics";

describe("senderDomain", () => {
  it("extrait le domaine de EMAIL_FROM", () => {
    expect(senderDomain("QuickShipDeals <commandes@quickshipdeals.fr>")).toBe("quickshipdeals.fr");
    expect(senderDomain("contact@mail.exemple.com")).toBe("mail.exemple.com");
    expect(senderDomain(undefined)).toBeNull();
    expect(senderDomain("pas-une-adresse")).toBeNull();
  });
});
