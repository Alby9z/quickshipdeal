import { describe, expect, it } from "vitest";
import { renderEmail } from "./templates";
import { businessSchema } from "@/modules/settings/service";

describe("e-mail de retard de livraison", () => {
  it("donne le numéro de commande, le suivi et le lien", () => {
    const r = renderEmail("delivery_delayed", { orderNumber: "QSD-1", trackingNumber: "LP123<b>", trackingUrl: "https://exemple.fr/suivi" }, { siteUrl: "https://exemple.fr", business: businessSchema.parse({}) });
    expect(r.subject).toBe("Votre commande QSD-1 prend du retard");
    expect(r.html).toContain("LP123&lt;b&gt;");
    expect(r.html).toContain("https://exemple.fr/suivi");
  });
});
