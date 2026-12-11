/**
 * The SRS section 9 journey, played against a running backend.
 *
 * This is an integration test on purpose: it talks to the real API with the
 * demo accounts, so it fails when a request shape, a role guard or a field
 * name drifts — the things a unit test with a stubbed fetch would never catch.
 *
 * Reported as skipped when no API answers. Start one with:
 *     cd backend && python -m seed.seed_demo && python -m uvicorn app.main:app
 */

import { screen, waitFor } from "@testing-library/react";
import { describe, expect } from "vitest";

import { ACCOUNT_ROLES, ACCOUNTS, itWithApi as it, openPage, signIn } from "./harness";
import { api, setToken } from "@/lib/api";
import { company, ui } from "@/lib/texts";

describe("SRS section 9 journey", () => {
  it("logs in with every demo account and lands on its role's data", async () => {
    for (const [key, email] of Object.entries(ACCOUNTS)) {
      const role = ACCOUNT_ROLES[key as keyof typeof ACCOUNTS];
      await signIn(email);
      const me = await api.me();
      expect(me.role, `${email} should be a ${role}`).toBe(role);
    }
  });

  it("walks the supply side: listing, match, offer, acceptance, collection", async () => {
    // 1. The farmer has at least one open listing (seeded, or from the UI).
    await signIn(ACCOUNTS.supplier);
    const mine = await api.myListings({ page_size: 50 });
    expect(mine.items.length).toBeGreaterThan(0);

    // 2. The company sees scored matches with an auditable breakdown.
    await signIn(ACCOUNTS.company);
    const matches = await api.matches({ limit: 20 });
    expect(matches.criteria.accepted_categories.length).toBeGreaterThan(0);
    expect(matches.disclaimer).toBeTruthy();
    for (const match of matches.items) {
      expect(match.score).toBeGreaterThanOrEqual(0);
      expect(match.score).toBeLessThanOrEqual(1);
      expect(Object.keys(match.breakdown).length).toBeGreaterThan(0);
      expect(match.explanation).toBeTruthy();
    }

    // 3. A collected purchase exists, which is what a batch may use (13.4).
    const offers = await api.myOffers({ status: "accepted", page_size: 50 });
    const collected = offers.items.filter((offer) => offer.collection_status === "collected");
    expect(collected.length).toBeGreaterThan(0);
  });

  it("plans a mix, keeps every figure indicative, and refuses a dirty one", async () => {
    await signIn(ACCOUNTS.company);
    const categories = await api.categories();
    const first = categories[0];
    expect(first).toBeDefined();

    const plan = await api.planBatch({
      process_type: "composting",
      inputs: [
        {
          category_id: first!.id,
          quantity_kg: 4000,
          moisture_pct: 55,
          contamination_visible: false,
        },
      ],
    });
    expect(plan.disclaimer).toBeTruthy();
    expect(plan.blocked).toBe(false);

    // Rule 13.6: visible contamination blocks the calculation.
    const dirty = await api.planBatch({
      process_type: "composting",
      inputs: [
        {
          category_id: first!.id,
          quantity_kg: 4000,
          contamination_visible: true,
        },
      ],
    });
    expect(dirty.blocked).toBe(true);
    expect(dirty.warnings.length).toBeGreaterThan(0);
  });

  it("advises the buyer without ever giving a dose, and orders at the server's total", async () => {
    await signIn(ACCOUNTS.buyer);
    await api.putSoil({ wilaya: "Biskra", ph: 7.9, ec_ds_m: 2.2, from_lab_test: false });

    const crops = await api.crops();
    const crop = crops[0];
    expect(crop).toBeDefined();

    const advice = await api.adviseFertilizer({ crop_code: crop!.code });
    for (const item of advice) {
      expect(item.disclaimer).toBeTruthy();
      expect(item.explanation).toBeTruthy();
      // IA-4: no dose. The engine's own wording is the opposite claim -
      // "no application dose is given" - so look for a quantity per hectare,
      // which is what a prescription would actually look like.
      expect(JSON.stringify(item)).not.toMatch(/\d\s*(kg|t|g|l)\s*\/?\s*(ha|hectare)/i);
    }

    const products = await api.products({ page_size: 20 });
    const product = products.items.find((item) => item.stock_kg >= 10);
    expect(product).toBeDefined();

    const order = await api.placeOrder(product!.id, 10);
    expect(order.total_dzd).toBeCloseTo(order.quantity_kg * order.price_per_kg_dzd, 2);
    expect(order.status).toBe("placed");

    const cancelled = await api.cancelOrder(order.id);
    expect(cancelled.status).toBe("cancelled");
    // Seven round trips to a real API, the advisor's scoring among them: this
    // one needs more than the 5 s default, like the page tests.
  }, 30_000);

  it("serves the public passport with its five stages and no supplier name", async () => {
    await signIn(ACCOUNTS.buyer);
    const products = await api.products({ page_size: 20 });
    const product = products.items[0];
    expect(product).toBeDefined();

    // Anonymous on purpose: a QR code is scanned without an account (section 12).
    setToken(null);
    const passport = await api.passport(product!.passport_slug);
    // Origin and collection are lists: a batch has several inputs.
    expect(passport.origin.length).toBeGreaterThan(0);
    expect(passport.collection.length).toBeGreaterThan(0);
    expect(passport.transformation.company).toBeTruthy();
    expect(passport.quality.composition).toBeTruthy();
    // Section 12: the farmer's name is never published.
    for (const row of passport.collection) {
      expect(row.supplier).toBe("masked");
    }
  });

  it("renders the company overview with the real numbers in it", { timeout: 30_000 }, async () => {
    const { Route } = await import("@/routes/dashboard/company/index");
    const component = Route.options.component;
    expect(component).toBeDefined();

    await openPage(ACCOUNTS.company, component as () => React.ReactNode);

    // The company's own name comes from GET /auth/me, the stat labels from
    // the page, and the counters from /matches, /batches, /offers, /orders:
    // seeing all three means the session, the guard and the queries all ran.
    // The stat cards only appear once /batches, /offers and /orders have all
    // answered, so waiting for one of their labels waits for the real data.
    await waitFor(
      () => {
        expect(screen.getByText(company.home.newMatches)).toBeInTheDocument();
      },
      { timeout: 20_000 },
    );
    expect(screen.getAllByText(/Exemple Compost/i).length).toBeGreaterThan(0);
    expect(screen.getByText(company.home.stock)).toBeInTheDocument();
    expect(screen.getByText(company.home.ordersToHandle)).toBeInTheDocument();
    // The two blocks that replaced the "what to do next" list.
    expect(screen.getByText(company.home.runningTitle)).toBeInTheDocument();
    expect(screen.getByText(company.home.nextCollectionTitle)).toBeInTheDocument();
  });
});
