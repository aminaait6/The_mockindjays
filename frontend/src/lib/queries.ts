/**
 * Query keys and the handful of hooks shared by more than one screen.
 *
 * Page-specific queries stay in their route file; what lives here is the key
 * namespace (so an invalidation from one screen reaches the others) and the
 * reference data, which every form needs and which almost never changes.
 */

import { useQuery, type UseMutationOptions } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { api, errorMessage } from "./api";

/** One namespace per endpoint family, so invalidations stay surgical. */
export const keys = {
  me: ["auth", "me"] as const,
  wilayas: ["ref", "wilayas"] as const,
  categories: ["ref", "categories"] as const,
  crops: ["ref", "crops"] as const,
  listings: ["waste"] as const,
  myListings: (params?: unknown) => ["waste", "mine", params ?? null] as const,
  listingSearch: (params?: unknown) => ["waste", "search", params ?? null] as const,
  listing: (id: number) => ["waste", id] as const,
  offers: ["offers"] as const,
  myOffers: (params?: unknown) => ["offers", "mine", params ?? null] as const,
  matches: (params?: unknown) => ["matches", params ?? null] as const,
  radar: (params?: unknown) => ["radar", params ?? null] as const,
  regional: (params?: unknown) => ["resources", "regional", params ?? null] as const,
  batches: (params?: unknown) => ["batches", params ?? null] as const,
  batch: (id: number) => ["batches", id] as const,
  products: (params?: unknown) => ["products", params ?? null] as const,
  product: (id: number) => ["products", id] as const,
  orders: ["orders"] as const,
  myOrders: (params?: unknown) => ["orders", "mine", params ?? null] as const,
  soil: () => ["soil"] as const,
  impactMe: (params?: unknown) => ["impact", "me", params ?? null] as const,
  impactNational: (params?: unknown) => ["impact", "national", params ?? null] as const,
  impactOffer: (id: number) => ["impact", "offer", id] as const,
  passport: (slug: string) => ["passport", slug] as const,
  adminUsers: (params?: unknown) => ["admin", "users", params ?? null] as const,
  adminStats: () => ["admin", "stats"] as const,
};

/** Reference data barely moves: cache it for the session. */
const REFERENCE_STALE_TIME = 60 * 60 * 1000;

export function useWilayas() {
  return useQuery({
    queryKey: keys.wilayas,
    queryFn: api.wilayas,
    staleTime: REFERENCE_STALE_TIME,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: keys.categories,
    queryFn: api.categories,
    staleTime: REFERENCE_STALE_TIME,
  });
}

/**
 * Turn a waste category code into its French name.
 *
 * The API returns `date_palm_residue` on a listing, an offer and a match,
 * because the code is the stable key; only GET /categories carries the name.
 * Returns the code itself until that list has loaded, and for a code the
 * reference table does not know, so a screen never shows an empty cell.
 */
export function useCategoryLabel(): (code: string | null | undefined) => string {
  const categories = useCategories();
  return useCallback(
    (code) => {
      if (!code) return "\u2014";
      const match = categories.data?.find((item) => item.code === code);
      return match?.name_fr ?? code;
    },
    [categories.data],
  );
}

export function useCrops() {
  return useQuery({
    queryKey: keys.crops,
    queryFn: api.crops,
    staleTime: REFERENCE_STALE_TIME,
  });
}

/**
 * Default mutation error handler: the backend's own `detail`, as a toast.
 *
 * Spread it into `useMutation` so every write surfaces the business rule that
 * refused it ("Cette annonce n'est plus ouverte") instead of a silent failure.
 */
export const toastOnError: Pick<UseMutationOptions<unknown, Error, unknown>, "onError"> = {
  onError: (error) => toast.error(errorMessage(error)),
};

/** Same thing, for a `catch` or a non-mutation call. */
export function reportError(error: unknown) {
  toast.error(errorMessage(error));
}
