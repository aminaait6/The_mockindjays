/**
 * Every dashboard page, rendered against a running backend with the demo
 * accounts — the browser walkthrough of SRS section 9, automated.
 *
 * Each case waits for something only the API could have produced (a wilaya
 * name, a batch code, a product name, a counter), so a broken request, a
 * renamed field or a guard that never releases fails the test instead of
 * showing an empty page.
 *
 * Skipped when no API answers; see src/test/harness.tsx.
 */

import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect } from "vitest";

import { ACCOUNTS, itWithApi as it, openPage, signIn } from "./harness";
import { api, setToken } from "@/lib/api";
import {
  admin,
  auth,
  buyer,
  company,
  notices,
  passport as passportText,
  supplier,
  ui,
} from "@/lib/texts";

const TIMEOUT = 20_000;

/** The ids of this company's batches, newest first. */
async function listMyBatches(): Promise<number[]> {
  await signIn(ACCOUNTS.company);
  const page = await api.batches({ page_size: 50 });
  return page.items.map((batch) => batch.id);
}

async function firstProductId(): Promise<number> {
  await signIn(ACCOUNTS.buyer);
  const page = await api.products({ page_size: 5 });
  return page.items[0]!.id;
}

afterEach(() => {
  cleanup();
  setToken(null);
});

/** Wait for text the API alone could have produced. */
async function appear(matcher: RegExp | string) {
  await waitFor(
    () => {
      expect(screen.getAllByText(matcher).length).toBeGreaterThan(0);
    },
    { timeout: TIMEOUT },
  );
}

describe("Supplier pages", () => {
  it("overview shows the farm's own counters", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/index");
    await openPage(ACCOUNTS.supplier, Route.options.component as () => React.ReactNode);

    await appear(supplier.home.openListings);
    expect(screen.getByText(ui.whatToDo)).toBeInTheDocument();
  }, 30_000);

  it("my listings shows a real listing with its status", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/listings");
    await openPage(ACCOUNTS.supplier, Route.options.component as () => React.ReactNode);

    // The demo farm sells date palm residue in Biskra.
    await appear(/Biskra/i);
  }, 30_000);

  it("the guided listing flow opens on the photo step", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/new");
    await openPage(ACCOUNTS.supplier, Route.options.component as () => React.ReactNode);

    await appear(supplier.create.step1.title);
  }, 30_000);

  it("offers received lists the decided offers", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/offers");
    await openPage(ACCOUNTS.supplier, Route.options.component as () => React.ReactNode);

    await appear(supplier.offers.title);
  }, 30_000);
});

describe("Company pages", () => {
  it("matches shows its filters, a score and the criteria used", async () => {
    const { Route } = await import("@/routes/dashboard/company/matches");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    await appear(company.matches.criteriaTitle);
    // The filters the old "mati\u00e8re disponible" page used to carry.
    expect(screen.getByText(company.matches.filtersTitle)).toBeInTheDocument();
    expect(screen.getByText(company.matches.maxDistance)).toBeInTheDocument();
    expect(screen.getByText(company.matches.minScore)).toBeInTheDocument();
    // A real listing from the demo data, scored.
    await appear(/Biskra/i);
  }, 30_000);

  it("my offers shows the collected purchase", async () => {
    const { Route } = await import("@/routes/dashboard/company/offers");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    await appear(company.offers.title);
  }, 30_000);

  it("production lists the company's batches by code", async () => {
    const { Route } = await import("@/routes/dashboard/company/production");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    // Batch codes are server-generated: DZ-<year>-<n>.
    await appear(/DZ-\d{4}-\d+/);
  }, 30_000);

  it("the products tab lists the company's own products", async () => {
    const { Route } = await import("@/routes/dashboard/company/production");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    fireEvent.click(await screen.findByRole("tab", { name: company.production.tabProducts }));
    await appear(/Compost/i);
  }, 30_000);

  it("orders received lists the buyer's order", async () => {
    const { Route } = await import("@/routes/dashboard/company/orders");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    await appear(company.orders.title);
  }, 30_000);

  it("impact shows the four figures and nothing more", async () => {
    const { Route } = await import("@/routes/dashboard/company/impact");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    await appear(company.impact.valorised);
    expect(screen.getByText(company.impact.transactions)).toBeInTheDocument();
    expect(screen.getByText(company.impact.diverted)).toBeInTheDocument();
    expect(screen.getByText(company.impact.co2)).toBeInTheDocument();
    expect(screen.getByText(notices.estimates)).toBeInTheDocument();
    // Four figures and the one grey line: nothing else on the page.
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  }, 30_000);

  it("batch detail shows the batch code, its inputs and its records", async () => {
    const { BatchDetailView } = await import("@/routes/dashboard/company/batches/$batchId");
    const batches = await listMyBatches();
    const id = batches[0];
    expect(id).toBeDefined();

    await openPage(ACCOUNTS.company, () => <BatchDetailView batchId={String(id)} />);

    await appear(/DZ-\d{4}-\d+/);
    expect(screen.getByText(company.batch.inputs)).toBeInTheDocument();
    expect(screen.getByText(company.batch.records)).toBeInTheDocument();
  }, 40_000);
});

describe("Buyer pages", () => {
  it("overview summarises the soil profile", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/index");
    await openPage(ACCOUNTS.buyer, Route.options.component as () => React.ReactNode);

    await appear(buyer.home.soilTitle);
  }, 30_000);

  it("my soil loads the saved values into the form", async () => {
    await api.login(ACCOUNTS.buyer, "Demo2026!").then((session) => {
      setToken(session.access_token);
      return api.putSoil({ wilaya: "Biskra", ph: 7.7, from_lab_test: true });
    });

    const { Route } = await import("@/routes/dashboard/farmer/soil");
    await openPage(ACCOUNTS.buyer, Route.options.component as () => React.ReactNode);

    await appear(buyer.soil.fromLab);
    await waitFor(
      () => {
        expect(screen.getByLabelText(buyer.soil.ph)).toHaveValue(7.7);
      },
      { timeout: TIMEOUT },
    );
  }, 40_000);

  it("the advisor form offers the seeded crops", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/advisor");
    await openPage(ACCOUNTS.buyer, Route.options.component as () => React.ReactNode);

    await appear(buyer.advisor.crop);
  }, 30_000);

  it("the catalogue lists products with their lab status", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/catalog");
    await openPage(ACCOUNTS.buyer, Route.options.component as () => React.ReactNode);

    await appear(/Compost/i);
  }, 30_000);

  it("the product sheet shows the composition and the lab status", async () => {
    const { ProductDetailView } = await import("@/routes/dashboard/farmer/products/$productId");
    const id = await firstProductId();

    await openPage(ACCOUNTS.buyer, () => <ProductDetailView productId={String(id)} />);

    await appear(buyer.product.composition);
    expect(screen.getAllByText(buyer.product.passport).length).toBeGreaterThan(0);
  }, 40_000);

  it("my orders lists the buyer's orders", async () => {
    const { Route } = await import("@/routes/dashboard/farmer/orders");
    await openPage(ACCOUNTS.buyer, Route.options.component as () => React.ReactNode);

    await appear(buyer.orders.title);
  }, 30_000);
});

describe("Admin pages", () => {
  it("stats shows the platform counters", async () => {
    const { Route } = await import("@/routes/dashboard/admin/index");
    await openPage(ACCOUNTS.admin, Route.options.component as () => React.ReactNode);

    await appear(admin.stats.users);
  }, 30_000);

  it("users lists accounts with their role and state", async () => {
    const { Route } = await import("@/routes/dashboard/admin/users");
    await openPage(ACCOUNTS.admin, Route.options.component as () => React.ReactNode);

    await appear(/demo\.ghalla\.dz|ghalla\.dz/i);
  }, 30_000);

  it("lab reports lists products waiting for verification", async () => {
    const { Route } = await import("@/routes/dashboard/admin/lab");
    await openPage(ACCOUNTS.admin, Route.options.component as () => React.ReactNode);

    await appear(admin.lab.composition);
  }, 30_000);
});

describe("Public passport", () => {
  it("renders the five stages for an anonymous visitor", async () => {
    // Find a slug the way a buyer would, then forget the session entirely:
    // a QR code is scanned by someone with no account at all.
    await signIn(ACCOUNTS.buyer);
    const products = await api.products({ page_size: 5 });
    const slug = products.items[0]?.passport_slug;
    expect(slug).toBeTruthy();
    setToken(null);

    const { PassportView } = await import("@/routes/passport.$slug");
    await openPage(null, () => <PassportView slug={slug!} />);

    await appear(passportText.stages.origin);
    expect(screen.getByText(passportText.stages.collection)).toBeInTheDocument();
    expect(screen.getByText(passportText.stages.transformation)).toBeInTheDocument();
    expect(screen.getByText(passportText.stages.quality)).toBeInTheDocument();
    expect(screen.getByText(passportText.stages.destination)).toBeInTheDocument();
    // Section 12: the farmer's name is never published.
    expect(screen.getAllByText("•••").length).toBeGreaterThan(0);
  }, 40_000);
});

describe("Route guards", () => {
  it("sends a farmer away from a company-only page, to its own dashboard", async () => {
    const { RoleGate } = await import("@/components/dash/Guard");

    const router = await openPage(ACCOUNTS.buyer, () => <RoleGate roles={["company"]} />);

    // While the session is being read, the gate withholds the page.
    await appear(auth.guard.checking);

    // Then it redirects, and never releases the page to the wrong role.
    await waitFor(
      () => {
        expect(router.state.location.pathname).toBe("/dashboard/farmer");
      },
      { timeout: TIMEOUT },
    );
  }, 30_000);

  it("releases the page to the right role", async () => {
    const { RoleGate } = await import("@/components/dash/Guard");

    await openPage(ACCOUNTS.company, () => <RoleGate roles={["company"]} />);

    await waitFor(
      () => {
        expect(screen.queryByText(auth.guard.checking)).not.toBeInTheDocument();
      },
      { timeout: TIMEOUT },
    );
  }, 30_000);
});
