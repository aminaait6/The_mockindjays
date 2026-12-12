/**
 * The assistant panel, with the chat call stubbed.
 *
 * `api.assistantChat` is replaced in every case here: a test must never reach
 * Gemini — it would be slow, flaky and billable, and it would stop proving
 * anything about this component. What is under test is the panel's own
 * behaviour: which role sees which chips, that a photo button belongs to the
 * farmer alone, that cards render the numbers the API sent, and that a
 * pending action writes nothing until the user clicks "Confirmer".
 *
 * Signing in still needs the API, so these cases skip with the rest.
 */

import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, vi } from "vitest";

import { ACCOUNTS, itWithApi as it, openPage } from "./harness";
import { api } from "@/lib/api";
import type { AssistantChatOut } from "@/lib/api-types";
import { assistant as t } from "@/lib/texts";

const TIMEOUT = 30_000;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function stubChat(reply: Partial<AssistantChatOut>) {
  return vi.spyOn(api, "assistantChat").mockResolvedValue({
    reply: "Voici ce que disent vos données.",
    cards: [],
    pending_action: null,
    unavailable_reason: null,
    ...reply,
  });
}

/** What a route module exposes that this harness needs. */
type RouteModule = { Route: { options: { component?: unknown } } };

/** Mount a dashboard page, then open the assistant from its floating button. */
async function openAssistant(email: string, importPage: () => Promise<RouteModule>) {
  const { Route } = await importPage();
  await openPage(email, Route.options.component as () => React.ReactNode);
  const button = await waitFor(() => screen.getByRole("button", { name: t.open }), {
    timeout: TIMEOUT,
  });
  fireEvent.click(button);
  await screen.findByText(t.greeting);
}

describe("the assistant panel", () => {
  it(
    "offers the farmer's own suggestions and a photo button",
    async () => {
      await openAssistant(ACCOUNTS.buyer, () => import("@/routes/dashboard/farmer/index"));

      for (const suggestion of t.suggestions.farmer) {
        expect(screen.getByRole("button", { name: suggestion })).toBeInTheDocument();
      }
      expect(screen.getByRole("button", { name: t.photo.add })).toBeInTheDocument();
      // A farmer never sees the company's chips.
      expect(screen.queryByText(t.suggestions.company[0]!)).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "offers the company's suggestions and no photo button",
    async () => {
      await openAssistant(ACCOUNTS.company, () => import("@/routes/dashboard/company/index"));

      for (const suggestion of t.suggestions.company) {
        expect(screen.getByRole("button", { name: suggestion })).toBeInTheDocument();
      }
      expect(screen.queryByRole("button", { name: t.photo.add })).toBeNull();
      expect(screen.queryByText(t.suggestions.farmer[0]!)).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "renders a sourcing plan with its shortfall and its indicative badge",
    async () => {
      const chat = stubChat({
        reply: "Il manque du fumier.",
        cards: [
          {
            kind: "sourcing",
            title: "Plan d'approvisionnement · Compost palmes + fumier",
            subtitle: "5 000 kg de matière à traiter",
            indicative: true,
            href: "/dashboard/company/matches",
            rows: [
              {
                category: "date_palm_residue",
                category_name: "Palmes de dattier",
                share_pct: 65,
                needed_kg: 3250,
                covered_kg: 4000,
                shortfall_kg: 0,
                listings: [{ listing_id: 1 }],
              },
              {
                category: "manure",
                category_name: "Fumier",
                share_pct: 35,
                needed_kg: 1750,
                covered_kg: 1000,
                shortfall_kg: 750,
                listings: [{ listing_id: 2 }],
              },
            ],
            fields: {
              est_purchase_dzd: 30000,
              est_transport_dzd: 4000,
              warnings: ["Répartition de la recette non vérifiée."],
            },
          },
        ],
      });
      await openAssistant(ACCOUNTS.company, () => import("@/routes/dashboard/company/index"));

      fireEvent.click(screen.getByRole("button", { name: t.suggestions.company[1]! }));

      await screen.findByText("Il manque du fumier.");
      expect(chat).toHaveBeenCalledOnce();
      expect(screen.getByText(/Plan d'approvisionnement/)).toBeInTheDocument();
      // The figures come from the API, so the shortfall must survive intact.
      expect(screen.getByText(new RegExp(`${t.card.shortfall}\\s*750`))).toBeInTheDocument();
      expect(screen.getByText(/non vérifiée/)).toBeInTheDocument();
      expect(screen.getByText(/Répartition/)).toBeInTheDocument();
    },
    TIMEOUT,
  );

  it(
    "writes nothing when a pending action is cancelled",
    async () => {
      stubChat({
        reply: "Voici l'offre à confirmer.",
        pending_action: {
          type: "create_offer",
          payload: { listing_id: 42, price_per_kg_dzd: 7 },
          summary: "Proposer 7 DZD/kg pour l'annonce #42 (Palmes, 4 000 kg).",
        },
      });
      const createOffer = vi.spyOn(api, "createOffer");
      await openAssistant(ACCOUNTS.company, () => import("@/routes/dashboard/company/index"));

      fireEvent.click(screen.getByRole("button", { name: t.suggestions.company[0]! }));
      await screen.findByText(/Proposer 7 DZD\/kg/);
      expect(screen.getByText(t.action.nothingWritten)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: t.action.cancel }));

      await screen.findByText(t.action.cancelled);
      expect(createOffer).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: t.action.confirm })).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "confirming a pending action calls the ordinary endpoint",
    async () => {
      stubChat({
        reply: "Voici la commande à confirmer.",
        pending_action: {
          type: "create_order",
          payload: { product_id: 1, quantity_kg: 50 },
          summary: "Commander 50 kg de « Compost » à 40 DZD/kg.",
        },
      });
      // Stubbed too: the point is that the panel calls it, not that it writes.
      const placeOrder = vi
        .spyOn(api, "placeOrder")
        .mockResolvedValue({ id: 99 } as Awaited<ReturnType<typeof api.placeOrder>>);
      await openAssistant(ACCOUNTS.buyer, () => import("@/routes/dashboard/farmer/index"));

      fireEvent.click(screen.getByRole("button", { name: t.suggestions.farmer[1]! }));
      await screen.findByText(/Commander 50 kg/);

      fireEvent.click(screen.getByRole("button", { name: t.action.confirm }));

      await waitFor(() => expect(placeOrder).toHaveBeenCalledWith(1, 50));
      await screen.findByText(t.action.orderDone);
    },
    TIMEOUT,
  );

  it(
    "an unavailable assistant says so without breaking the panel",
    async () => {
      stubChat({
        reply: "Assistant indisponible pour le moment.",
        unavailable_reason: "ai_not_configured",
      });
      await openAssistant(ACCOUNTS.buyer, () => import("@/routes/dashboard/farmer/index"));

      fireEvent.click(screen.getByRole("button", { name: t.suggestions.farmer[2]! }));

      await screen.findByText(/indisponible/i);
      // The input is still usable: the panel degraded, it did not break.
      expect(screen.getByRole("textbox", { name: t.placeholder })).toBeEnabled();
    },
    TIMEOUT,
  );
});
