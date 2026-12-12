/**
 * Mounting a real page in jsdom, the way the browser does.
 *
 * `openPage` mounts one page component under a synthetic router, with a real
 * session, a real query client and the language provider, so the page's own
 * requests go to the API and its copy comes from the active language.
 * A page that takes a URL parameter exports its body as a view component
 * taking that parameter as a prop, so it mounts here too: the generated route
 * tree cannot be mounted in jsdom, because its root route renders a whole
 * <html> document.
 *
 * This needs a running API: these are integration tests, not unit tests.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { it } from "vitest";

import { API_URL, api, setToken } from "@/lib/api";
import type { UserRole } from "@/lib/api-types";
import { AuthProvider } from "@/lib/auth";
import { LanguageProvider } from "@/lib/i18n";

export const PASSWORD = "Demo2026!";

/**
 * The demo accounts, keyed by what each one *does* in a test.
 *
 * `supplier` and `buyer` are both farmers now (docs/decisions.md): the names
 * say which side of the loop the test is playing, not the role of the
 * account. Keeping two farms is what lets a test check that one farmer cannot
 * touch another's listing.
 */
export const ACCOUNTS = {
  supplier: "ferme.biskra@demo.ghalla.dz",
  company: "contact@exemple-compost.dz",
  buyer: "phoeniciculteur.biskra@demo.ghalla.dz",
  admin: "admin@ghalla.dz",
} as const;

/** The role the API should report for each of them. */
export const ACCOUNT_ROLES: Record<keyof typeof ACCOUNTS, UserRole> = {
  supplier: "farmer",
  company: "company",
  buyer: "farmer",
  admin: "admin",
};

/** True when a GHALLA API answers, so the suite can skip instead of failing. */
export async function apiReachable(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/v1/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export const API_IS_UP = await apiReachable();

if (!API_IS_UP) {
  console.warn(
    `No GHALLA API at ${API_URL} — integration tests skipped. ` +
      "Start one with: cd backend && python -m seed.seed_demo && " +
      "python -m uvicorn app.main:app",
  );
}

/**
 * `it`, but reported as skipped when no API answers.
 *
 * Reported, not silently passed: a test that quietly returns early looks like
 * coverage it is not.
 */
export const itWithApi = API_IS_UP ? it : it.skip;

export async function signIn(email: string): Promise<void> {
  const session = await api.login(email, PASSWORD);
  setToken(session.access_token);
}

function newQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
}

/**
 * Mount a single page component, signed in as `email` (null for anonymous).
 *
 * Returns the router, so a test can assert where a guard sent the visitor.
 * The tree holds only this page, so any redirect leaves the router on a path
 * that matches nothing — which is exactly what makes it observable.
 */
export async function openPage(email: string | null, component: () => React.ReactNode) {
  if (email) {
    await signIn(email);
  } else {
    setToken(null);
  }

  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  render(
    <LanguageProvider>
      <QueryClientProvider client={newQueryClient()}>
        <AuthProvider>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <RouterProvider router={router as any} />
        </AuthProvider>
      </QueryClientProvider>
    </LanguageProvider>,
  );

  return router;
}
