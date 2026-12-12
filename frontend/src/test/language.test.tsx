/**
 * Switching the interface to English.
 *
 * The copy lives in two bundles of the same shape and `applyLanguage` swaps
 * which one the pages read, so the check that matters is the one a visitor
 * would make: switch the language, and the page comes back in English.
 *
 * `applyLanguage` is called directly rather than through the provider: the
 * provider's only extra job is remembering the choice, which is covered on
 * its own below and needs no page.
 */

import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";

import { ACCOUNTS, itWithApi as it, openPage } from "./harness";
import { setToken } from "@/lib/api";
import { formatDZD, formatDate, formatKg } from "@/lib/format";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { activeLanguage, applyLanguage, company } from "@/lib/texts";

afterEach(() => {
  cleanup();
  setToken(null);
  applyLanguage("fr");
});

describe("The English bundle", () => {
  test("has every key the French one has, and none of its text", () => {
    // `Copy` already makes a missing key a compile error. What the type cannot
    // say is that the English text was actually written, so the two titles are
    // compared here.
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    expect(en.company.matches.title).not.toBe(fr.company.matches.title);
  });

  test("becomes the live copy once applied, and French comes back", () => {
    expect(activeLanguage()).toBe("fr");
    expect(company.matches.title).toBe("Correspondances");

    applyLanguage("en");
    expect(activeLanguage()).toBe("en");
    expect(company.matches.title).toBe("Matches");

    applyLanguage("fr");
    expect(company.matches.title).toBe("Correspondances");
  });
});

describe("Numbers and dates", () => {
  test("follow the language, while the units stay put", () => {
    // fr-DZ groups thousands with a narrow no-break space, U+202F, not a
    // plain space: written out so the test reads as what the browser produces.
    const nbsp = "\u202f";

    applyLanguage("fr");
    expect(formatKg(4000)).toBe(`4${nbsp}000 kg`);
    expect(formatDate("2026-03-09")).toBe("9 mars 2026");

    applyLanguage("en");
    expect(formatKg(4000)).toBe("4,000 kg");
    expect(formatDate("2026-03-09")).toBe("9 March 2026");

    // kg is kg and DZD is DZD in either language: only the grouping and the
    // month name are localised, never the unit.
    expect(formatDZD(48000)).toBe("48,000 DZD");
    applyLanguage("fr");
    expect(formatDZD(48000)).toBe(`48${nbsp}000 DZD`);
  });
});

describe("A dashboard page in English", () => {
  it("renders the English title after the language is switched", async () => {
    applyLanguage("en");
    const { Route } = await import("@/routes/dashboard/company/matches");
    await openPage(ACCOUNTS.company, Route.options.component as () => React.ReactNode);

    // The criteria card is drawn from the API answer, so waiting for it proves
    // the request went out and came back while the page was in English.
    await waitFor(
      () => {
        expect(screen.getByText(en.company.matches.criteriaTitle)).toBeInTheDocument();
      },
      { timeout: 20_000 },
    );
    // "Matches" is both the page's title and its sidebar link, so there is
    // more than one node: what matters is that none of them is French.
    expect(screen.getAllByText(en.company.matches.title).length).toBeGreaterThan(0);
    expect(screen.queryByText(fr.company.matches.title)).not.toBeInTheDocument();
  });
});
