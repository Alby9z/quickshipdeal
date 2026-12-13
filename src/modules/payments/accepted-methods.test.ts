import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const { acceptedFromConfigurations } = await import("./accepted-methods");

const on = { available: true, display_preference: { value: "on" } };
const off = { available: true, display_preference: { value: "off" } };
const unavailable = { available: false, display_preference: { value: "on" } };

// Seuls les champs lus par la fonction comptent pour ces tests.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cfg = (c: Record<string, unknown>) => ({ is_default: true, active: true, ...c }) as any;

describe("moyens de paiement affichés", () => {
  it("n'affiche que les moyens actifs ET disponibles de la configuration par défaut", () => {
    expect(acceptedFromConfigurations([cfg({ card: on, apple_pay: on, google_pay: off, paypal: unavailable })])).toEqual(["card", "apple_pay"]);
  });

  it("PayPal seulement s'il est réellement activé", () => {
    expect(acceptedFromConfigurations([cfg({ card: on, paypal: on })])).toEqual(["card", "paypal"]);
  });

  it("ignore les configurations non utilisées par Checkout", () => {
    expect(acceptedFromConfigurations([cfg({ is_default: false, card: on }), cfg({ active: false, card: on })])).toEqual([]);
  });

  it("sans carte, pas d'Apple Pay ni de Google Pay", () => {
    expect(acceptedFromConfigurations([cfg({ card: off, apple_pay: on, google_pay: on })])).toEqual([]);
  });

  it("aucune configuration : rien n'est affiché", () => {
    expect(acceptedFromConfigurations([])).toEqual([]);
  });
});

import { paymentMethodsLabel } from "./label";

describe("paymentMethodsLabel", () => {
  it("ne cite que les moyens actifs", () => {
    expect(paymentMethodsLabel(["card", "apple_pay"])).toBe("Carte bancaire et Apple Pay");
    expect(paymentMethodsLabel(["card", "apple_pay", "google_pay", "paypal"])).toBe("Carte bancaire, Apple Pay, Google Pay et PayPal");
  });
  it("reste générique si Stripe ne répond pas", () => {
    expect(paymentMethodsLabel([])).toBe("Carte bancaire");
  });
});
