
"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  SOURCES,
  TOPICS,
  confirmSubscription,
  subscribe,
  unsubscribe,
  updatePreferences,
  type Preferences,
  type Source,
  type Topic,
} from "@/modules/newsletter/subscribers";
import { sendEmail } from "@/modules/emails/service";
import { nextTicketNumber } from "@/modules/orders/numbering";
import { getCurrentUser } from "@/modules/auth/session";

/* =========================================================
   NEWSLETTER
   ========================================================= */

const NL_SENT =
  "Merci ! Si cette adresse n'est pas déjà inscrite, un e-mail de confirmation vient de lui être envoyé (valable 48 h).";

/**
 * Inscription newsletter en double opt-in.
 */
export async function subscribeNewsletterAction(
  _: unknown,
  form: FormData,
): Promise<ActionResult> {
  try {
    const ip = clientIp(await headers());

    if (!(await rateLimit(`nl:${ip}`, 5, 600)).ok) {
      return { ok: false, error: "Trop de tentatives." };
    }

    if (form.get("website")) {
      return { ok: true, message: NL_SENT };
    }

    const email = z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .max(200)
      .parse(form.get("email"));

    if (form.get("consent") !== "on") {
      return {
        ok: false,
        error: "Merci de cocher la case de consentement.",
      };
    }

    const source = (SOURCES as readonly string[]).includes(
      String(form.get("source")),
    )
      ? (String(form.get("source")) as Source)
      : "footer";

    const result = await subscribe(email, source, ip);

    if (result.token) {
      await sendEmail({
        type: "newsletter_confirm",
        to: email,
        data: {
          url: `${siteUrl()}/newsletter/confirmation?t=${result.token}`,
        },
        idempotencyKey: `newsletter_confirm:${email}:${result.token}`,
      });
    }

    return { ok: true, message: NL_SENT };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Confirmation de newsletter par bouton.
 */
export async function confirmNewsletterAction(
  _: unknown,
  form: FormData,
): Promise<ActionResult> {
  const result = await confirmSubscription(String(form.get("t") ?? ""));

  if (result.ok) {
    return {
      ok: true,
      message: "Inscription confirmée. Merci !",
    };
  }

  return {
    ok: false,
    error:
      result.reason === "expired"
        ? "Ce lien a expiré : inscrivez-vous à nouveau."
        : "Lien invalide.",
  };
}

/**
 * Désinscription de la newsletter.
 */
export async function unsubscribeNewsletterAction(
  _: unknown,
  form: FormData,
): Promise<ActionResult> {
  const ok = await unsubscribe(String(form.get("t") ?? ""));

  return ok
    ? {
        ok: true,
        message: "Vous êtes désinscrit(e). Vous ne recevrez plus la newsletter.",
      }
    : {
        ok: false,
        error: "Lien invalide.",
      };
}

/**
 * Mise à jour des préférences newsletter.
 */
export async function newsletterPreferencesAction(
  _: unknown,
  form: FormData,
): Promise<ActionResult> {
  const topics = form
    .getAll("topics")
    .map(String)
    .filter((topic): topic is Topic => topic in TOPICS);

  const prefs: Preferences = {
    topics,
    categories: form.getAll("categories").map(String).slice(0, 30),
    frequency:
      form.get("frequency") === "mensuelle"
        ? "mensuelle"
        : "hebdomadaire",
  };

  const ok = await updatePreferences(String(form.get("t") ?? ""), prefs);

  if (!ok) {
    return { ok: false, error: "Lien invalide." };
  }

  return {
    ok: true,
    message: topics.length
      ? "Préférences enregistrées."
      : "Aucun thème choisi : vous êtes désinscrit(e).",
  };
}

/* =========================================================
   CONTACT CLIENT - MOTIFS ET CATÉGORIES
   ========================================================= */

const REQUESTS: Record<
  string,
  {
    label: string;
    category: "question" | "complaint" | "gdpr" | "other";
  }
> = {
  order_question: {
    label: "Question sur ma commande",
    category: "question",
  },
  order_confirmation: {
    label: "Confirmation de commande",
    category: "question",
  },
  order_change: {
    label: "Modification de commande",
    category: "question",
  },
  order_cancel: {
    label: "Annulation de commande",
    category: "question",
  },

  tracking: {
    label: "Suivi de colis",
    category: "question",
  },
  delivery_delay: {
    label: "Retard de livraison",
    category: "complaint",
  },
  not_received: {
    label: "Colis non reçu",
    category: "complaint",
  },
  address_change: {
    label: "Modification d'adresse",
    category: "question",
  },

  return: {
    label: "Demande de retour",
    category: "complaint",
  },
  exchange: {
    label: "Demande d'échange",
    category: "complaint",
  },
  refund: {
    label: "Demande de remboursement",
    category: "complaint",
  },
  damaged: {
    label: "Article endommagé",
    category: "complaint",
  },
  missing_item: {
    label: "Article manquant",
    category: "complaint",
  },

  product_question: {
    label: "Question sur un produit",
    category: "question",
  },
  availability: {
    label: "Disponibilité d'un produit",
    category: "question",
  },
  payment: {
    label: "Problème de paiement",
    category: "complaint",
  },
  invoice: {
    label: "Demande de facture",
    category: "question",
  },

  account: {
    label: "Problème de compte",
    category: "question",
  },
  personal_info: {
    label: "Informations personnelles",
    category: "question",
  },
  technical: {
    label: "Assistance technique",
    category: "complaint",
  },

  gdpr_access: {
    label: "Accès aux données personnelles",
    category: "gdpr",
  },
  gdpr_rectification: {
    label: "Rectification des données",
    category: "gdpr",
  },
  gdpr_deletion: {
    label: "Suppression des données",
    category: "gdpr",
  },
  gdpr_opposition: {
    label: "Opposition à l'utilisation des données",
    category: "gdpr",
  },
  gdpr_portability: {
    label: "Portabilité des données",
    category: "gdpr",
  },

  partnership: {
    label: "Demande de partenariat",
    category: "other",
  },
  professional: {
    label: "Demande professionnelle",
    category: "other",
  },
  general: {
    label: "Question générale",
    category: "question",
  },
  other: {
    label: "Autre demande",
    category: "other",
  },
};

/**
 * Motifs nécessitant un numéro de commande.
 */
const ORDER_REQUIRED = new Set([
  "order_question",
  "order_confirmation",
  "order_change",
  "order_cancel",
  "tracking",
  "delivery_delay",
  "not_received",
  "address_change",
  "return",
  "exchange",
  "refund",
  "damaged",
  "missing_item",
]);

/**
 * Validation des données du formulaire.
 */
const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Veuillez saisir votre nom.")
    .max(100),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Adresse e-mail invalide.")
    .max(200),

  subject: z
    .string()
    .trim()
    .min(3, "Le sujet est trop court.")
    .max(150),

  orderNumber: z
    .string()
    .trim()
    .max(40)
    .optional(),

  category: z.enum(["question", "complaint", "gdpr", "other"]),

  requestType: z
    .string()
    .trim()
    .min(1, "Veuillez choisir un motif.")
    .max(80),

  message: z
    .string()
    .trim()
    .min(10, "Votre message doit contenir au moins 10 caractères.")
    .max(5000, "Votre message est trop long."),
});

/* =========================================================
   ACTION PRINCIPALE DU FORMULAIRE DE CONTACT
   ========================================================= */

export async function contactAction(
  _: unknown,
  form: FormData,
): Promise<ActionResult> {
  try {
    // Protection anti-robot par champ invisible.
    if (String(form.get("website") ?? "").trim()) {
      return {
        ok: true,
        message: "Votre demande a bien été prise en compte.",
      };
    }

    // Limitation des envois pour éviter le spam.
    const ip = clientIp(await headers());

    if (!(await rateLimit(`contact:${ip}`, 3, 600)).ok) {
      return {
        ok: false,
        error: "Trop de messages envoyés. Réessayez plus tard.",
      };
    }

    // Lecture et validation des champs.
    const parsed = contactSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      subject: form.get("subject"),
      orderNumber: form.get("orderNumber") ?? undefined,
      category: form.get("category"),
      requestType: form.get("requestType"),
      message: form.get("message"),
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: "Merci de vérifier les champs du formulaire.",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<
          string,
          string[]
        >,
      };
    }

    const data = parsed.data;

    // Vérification du motif sélectionné.
    const request = REQUESTS[data.requestType];

    if (!request) {
      return {
        ok: false,
        error: "Le motif sélectionné est invalide.",
        fieldErrors: {
          requestType: ["Veuillez choisir un motif valide."],
        },
      };
    }

    // Vérification de cohérence entre motif et catégorie.
    if (data.category !== request.category) {
      return {
        ok: false,
        error:
          "La catégorie de votre demande est invalide. Veuillez réessayer.",
      };
    }

    // Vérification du numéro de commande obligatoire.
    if (
      ORDER_REQUIRED.has(data.requestType) &&
      !data.orderNumber?.trim()
    ) {
      return {
        ok: false,
        error: "Veuillez renseigner votre numéro de commande.",
        fieldErrors: {
          orderNumber: [
            "Le numéro de commande est obligatoire pour cette demande.",
          ],
        },
      };
    }

    // Récupération du compte connecté, si le client est connecté.
    const user = await getCurrentUser();

    // Recherche de la commande avec son numéro et l'e-mail du client.
    // Si aucune correspondance n'est trouvée, le ticket reste possible,
    // mais il ne sera pas associé à une commande.
    const order = data.orderNumber
      ? await db.order.findFirst({
          where: {
            number: data.orderNumber,
            email: data.email,
          },
        })
      : null;

    // Le motif est ajouté au sujet pour faciliter le tri des tickets.
    const ticketSubject = `${request.label} — ${data.subject}`;

    // Création du ticket et de son premier message.
    const ticket = await db.$transaction(async (tx) =>
      tx.supportTicket.create({
        data: {
          number: await nextTicketNumber(tx),
          email: data.email,
          name: data.name,
          subject: ticketSubject,
          category: request.category,
          userId: user?.id,
          orderId: order?.id,
          messages: {
            create: {
              body: data.message,
              authorId: user?.id,
            },
          },
        },
      }),
    );

    // Envoi de l'e-mail de confirmation.
    // Une erreur d'e-mail ne supprime pas le ticket déjà créé.
    try {
      await sendEmail({
        type: "contact_received",
        to: data.email,
        data: {
          name: data.name,
          subject: ticketSubject,
          ticketNumber: ticket.number,
        },
        idempotencyKey: `contact_received:${ticket.id}`,
      });
    } catch (emailError) {
      console.error(
        "Erreur d'envoi de confirmation du ticket :",
        emailError,
      );
    }

    return {
      ok: true,
      message: `Votre demande a bien été enregistrée. Référence : ${ticket.number}`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
