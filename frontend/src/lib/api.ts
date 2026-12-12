/**
 * The single door to the GHALLA backend (FastAPI, SRS v2.0 section 10).
 *
 * Everything the UI knows about the API lives here: the base URL, the Bearer
 * token, the `{detail, code}` error contract and one typed function per
 * endpoint. Components never call `fetch` themselves.
 *
 * The base URL comes from `VITE_API_URL` (see .env.example). The `/api/v1`
 * prefix is added here, so the variable holds the host only.
 */

import { activeLanguage, ui } from "./texts";
import type {
  AdminStatsOut,
  AdminUserOut,
  AdviceOut,
  AdviseIn,
  AiResultOut,
  AssistantChatOut,
  AssistantMessage,
  BatchDetailOut,
  BatchOut,
  BatchPlanIn,
  CompanyProfileOut,
  CompanyProfileUpdate,
  BatchPlanOut,
  BatchRecordOut,
  BatchStatus,
  BatchInputIn,
  CollectionStatus,
  CropOut,
  DisposalMethod,
  ImpactReportOut,
  ImpactSummaryOut,
  ListingOut,
  ListingSearchParams,
  ListingStatus,
  ListingUpdateIn,
  MatchesOut,
  NationalImpactOut,
  OfferCreateIn,
  OfferOut,
  OfferStatus,
  OrderOut,
  OrderStatus,
  Page,
  PassportOut,
  ProductClass,
  ProductOut,
  ProductSearchParams,
  RadarOut,
  RegionalOut,
  RegisteredUser,
  SoilIn,
  SoilOut,
  TokenResponse,
  UserOut,
  UserRegister,
  UserRole,
  UserUpdate,
  WasteCategoryOut,
  WilayaOut,
} from "./api-types";

export type * from "./api-types";

/** Host of the backend, without the /api/v1 prefix. */
export const API_URL = (import.meta.env["VITE_API_URL"] ?? "http://localhost:8000").replace(
  /\/+$/,
  "",
);
const V1 = `${API_URL}/api/v1`;

// --------------------------------------------------------------------------
// Errors: the backend always answers {"detail": ..., "code": ...} (SRS 10.1)
// --------------------------------------------------------------------------
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, detail: string, code: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }

  /** True when the session is gone and the user has to sign in again. */
  get isUnauthenticated() {
    return this.status === 401;
  }
}

/** The one string this module owns, in the interface language. */
function networkErrorMessage(): string {
  return ui.networkError(API_URL);
}

/**
 * Readable message for any thrown value, API error or network failure.
 *
 * An `ApiError` carries the API's own `detail`, which the API wrote in the
 * language this client asked for, so it is passed through untouched.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return ui.unexpectedError;
}

// --------------------------------------------------------------------------
// Token: kept in localStorage so a refresh keeps the session
// --------------------------------------------------------------------------
const TOKEN_KEY = "ghalla.token";
let memoryToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

export function getToken(): string | null {
  if (typeof window === "undefined") return null; // SSR has no session
  if (memoryToken === null) memoryToken = window.localStorage.getItem(TOKEN_KEY);
  return memoryToken;
}

export function setToken(token: string | null) {
  memoryToken = token;
  if (typeof window !== "undefined") {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  }
  tokenListeners.forEach((listener) => listener(token));
}

/** Subscribe to sign-in / sign-out; returns the unsubscribe function. */
export function onTokenChange(listener: (token: string | null) => void) {
  tokenListeners.add(listener);
  return () => tokenListeners.delete(listener);
}

// --------------------------------------------------------------------------
// The request helper
// --------------------------------------------------------------------------
type Query = Record<string, string | number | boolean | null | undefined>;

function withQuery(path: string, query?: Query) {
  if (!query) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    json?: unknown;
    form?: FormData;
    query?: Query;
    /** Public endpoints (login, register, passport, national impact). */
    anonymous?: boolean;
  } = {},
): Promise<T> {
  const { method = "GET", json, form, query, anonymous } = options;
  // Accept-Language on every request, public ones included: the API answers
  // with user-facing strings of its own (AI disclaimers, impact notes, matcher
  // explanations, error details) and has to know which language to use.
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": activeLanguage(),
  };
  if (json !== undefined) headers["Content-Type"] = "application/json";
  if (!anonymous) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  // FormData sets its own multipart boundary — never set Content-Type for it.
  const body = form ?? (json !== undefined ? JSON.stringify(json) : null);
  const init: RequestInit = body === null ? { method, headers } : { method, headers, body };

  let response: Response;
  try {
    response = await fetch(`${V1}${withQuery(path, query)}`, init);
  } catch {
    throw new ApiError(0, networkErrorMessage(), "NETWORK_ERROR");
  }

  if (response.status === 204) return undefined as T;

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const body = (payload ?? {}) as { detail?: unknown; code?: unknown };
    const detail =
      typeof body.detail === "string" && body.detail ? body.detail : `Erreur ${response.status}`;
    const code = typeof body.code === "string" && body.code ? body.code : "HTTP_ERROR";
    throw new ApiError(response.status, detail, code);
  }

  return payload as T;
}

/** Page/page_size defaults used by every list screen. */
export const PAGE_SIZE = 20;

/** An empty page, for optimistic rendering before the first answer. */
export function emptyPage<T>(pageSize = PAGE_SIZE): Page<T> {
  return { items: [], total: 0, page: 1, page_size: pageSize };
}

// --------------------------------------------------------------------------
// 10.2 Authentication and reference data
// --------------------------------------------------------------------------
export const api = {
  health: () => request<Record<string, boolean>>("/health", { anonymous: true }),

  register: (payload: UserRegister) =>
    request<RegisteredUser>("/auth/register", { method: "POST", json: payload, anonymous: true }),

  login: (email: string, password: string) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      json: { email, password },
      anonymous: true,
    }),

  me: () => request<UserOut>("/auth/me"),

  updateMe: (payload: UserUpdate) =>
    request<UserOut>("/auth/me", { method: "PATCH", json: payload }),

  /** The company's matching criteria, set after sign-up (onboarding, RF-E1). */
  updateMyCompany: (payload: CompanyProfileUpdate) =>
    request<CompanyProfileOut>("/auth/me/company", { method: "PATCH", json: payload }),

  wilayas: () => request<WilayaOut[]>("/wilayas"),
  categories: () => request<WasteCategoryOut[]>("/categories"),
  crops: () => request<CropOut[]>("/crops"),

  // ------------------------------------------------------------------------
  // 10.3 Waste listings and photo AI
  // ------------------------------------------------------------------------
  /** IA-1. Never throws on an AI failure: the answer carries the fallback. */
  /**
   * Ask the assistant (POST /assistant/chat).
   *
   * Always multipart, because a farmer can attach a photo to the same turn.
   * The body carries the conversation and nothing else: the caller is the
   * JWT's user, so no identifier is ever sent from here.
   */
  assistantChat: (messages: AssistantMessage[], image?: File | null) => {
    const form = new FormData();
    form.append("messages", JSON.stringify(messages));
    if (image) form.append("image", image);
    return request<AssistantChatOut>("/assistant/chat", { method: "POST", form });
  },

  classifyWaste: (image: File) => {
    const form = new FormData();
    form.append("image", image);
    return request<AiResultOut>("/ai/classify-waste", { method: "POST", form });
  },

  publishListing: (payload: {
    category_id: number;
    quantity_kg: number;
    price_per_kg_dzd: number;
    disposal_method: DisposalMethod;
    wilaya?: string | null;
    lat?: number | null;
    lng?: number | null;
    available_from?: string | null;
    description?: string | null;
    image?: File | null;
    /** The AI result as returned by classifyWaste, serialized. */
    ai_result?: AiResultOut | null;
  }) => {
    const form = new FormData();
    form.append("category_id", String(payload.category_id));
    form.append("quantity_kg", String(payload.quantity_kg));
    form.append("price_per_kg_dzd", String(payload.price_per_kg_dzd));
    form.append("disposal_method", payload.disposal_method);
    if (payload.wilaya) form.append("wilaya", payload.wilaya);
    if (payload.lat != null) form.append("lat", String(payload.lat));
    if (payload.lng != null) form.append("lng", String(payload.lng));
    if (payload.available_from) form.append("available_from", payload.available_from);
    if (payload.description) form.append("description", payload.description);
    if (payload.image) form.append("image", payload.image);
    if (payload.ai_result) form.append("ai_result", JSON.stringify(payload.ai_result));
    return request<ListingOut>("/waste", { method: "POST", form });
  },

  searchListings: (params: ListingSearchParams = {}) =>
    request<Page<ListingOut>>("/waste", { query: params as Query }),

  myListings: (params: { status?: ListingStatus; page?: number; page_size?: number } = {}) =>
    request<Page<ListingOut>>("/waste/mine", { query: params as Query }),

  getListing: (id: number) => request<ListingOut>(`/waste/${id}`),

  updateListing: (id: number, payload: ListingUpdateIn) =>
    request<ListingOut>(`/waste/${id}`, { method: "PATCH", json: payload }),

  // ------------------------------------------------------------------------
  // 10.5 Offers and collection
  // ------------------------------------------------------------------------
  createOffer: (payload: OfferCreateIn) =>
    request<OfferOut>("/offers", { method: "POST", json: payload }),

  myOffers: (
    params: { status?: OfferStatus; listing_id?: number; page?: number; page_size?: number } = {},
  ) => request<Page<OfferOut>>("/offers/mine", { query: params as Query }),

  acceptOffer: (id: number) => request<OfferOut>(`/offers/${id}/accept`, { method: "PATCH" }),
  rejectOffer: (id: number) => request<OfferOut>(`/offers/${id}/reject`, { method: "PATCH" }),
  withdrawOffer: (id: number) => request<OfferOut>(`/offers/${id}/withdraw`, { method: "PATCH" }),
  setCollection: (id: number, collection_status: CollectionStatus) =>
    request<OfferOut>(`/offers/${id}/collection`, {
      method: "PATCH",
      json: { collection_status },
    }),

  // ------------------------------------------------------------------------
  // 10.4 Matching, radar and regional resources
  // ------------------------------------------------------------------------
  matches: (params: { limit?: number; category?: string } = {}) =>
    request<MatchesOut>("/matches", { query: params as Query }),

  radar: (params: { radius_km?: number; category?: string } = {}) =>
    request<RadarOut>("/radar", { query: params as Query }),

  regionalResources: (params: { category?: string; wilaya?: string } = {}) =>
    request<RegionalOut>("/resources/regional", { query: params as Query }),

  // ------------------------------------------------------------------------
  // 10.6 Production batches and products
  // ------------------------------------------------------------------------
  planBatch: (payload: BatchPlanIn) =>
    request<BatchPlanOut>("/batches/plan", { method: "POST", json: payload }),

  createBatch: (payload: { process_type: string; inputs: BatchInputIn[] }) =>
    request<BatchDetailOut>("/batches", { method: "POST", json: payload }),

  batches: (params: { status?: BatchStatus; page?: number; page_size?: number } = {}) =>
    request<Page<BatchOut>>("/batches", { query: params as Query }),

  getBatch: (id: number) => request<BatchDetailOut>(`/batches/${id}`),

  addBatchRecord: (id: number, payload: { step: string; notes?: string | null }) =>
    request<BatchRecordOut>(`/batches/${id}/records`, { method: "POST", json: payload }),

  setBatchStatus: (id: number, status: BatchStatus) =>
    request<BatchDetailOut>(`/batches/${id}/status`, { method: "PATCH", json: { status } }),

  publishProduct: (payload: {
    batch_id: number;
    name: string;
    product_class: ProductClass;
    price_per_kg_dzd: number;
    stock_kg: number;
    n_pct: number;
    p_pct: number;
    k_pct: number;
    organic_matter_pct: number;
    ph: number;
    ec_ds_m: number;
    lab_name: string;
    lab_report: File;
  }) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      form.append(key, value instanceof File ? value : String(value));
    }
    return request<ProductOut>("/products", { method: "POST", form });
  },

  products: (params: ProductSearchParams = {}) =>
    request<Page<ProductOut>>("/products", { query: params as Query }),

  getProduct: (id: number) => request<ProductOut>(`/products/${id}`),

  updateProduct: (id: number, payload: { price_per_kg_dzd?: number; stock_kg?: number }) =>
    request<ProductOut>(`/products/${id}`, { method: "PATCH", json: payload }),

  /** Public: the batch passport behind the QR code (section 12). */
  passport: (slug: string) => request<PassportOut>(`/passport/${slug}`, { anonymous: true }),

  // ------------------------------------------------------------------------
  // 10.7 Soil, advisor and orders
  // ------------------------------------------------------------------------
  soil: () => request<SoilOut>("/soil"),
  putSoil: (payload: SoilIn) => request<SoilOut>("/soil", { method: "PUT", json: payload }),

  /** IA-4. Returns a ranked list, best first. */
  adviseFertilizer: (payload: AdviseIn) =>
    request<AdviceOut[]>("/ai/advise-fertilizer", { method: "POST", json: payload }),

  placeOrder: (product_id: number, quantity_kg: number) =>
    request<OrderOut>("/orders", { method: "POST", json: { product_id, quantity_kg } }),

  myOrders: (params: { status?: OrderStatus; page?: number; page_size?: number } = {}) =>
    request<Page<OrderOut>>("/orders/mine", { query: params as Query }),

  getOrder: (id: number) => request<OrderOut>(`/orders/${id}`),

  setOrderStatus: (id: number, status: OrderStatus) =>
    request<OrderOut>(`/orders/${id}/status`, { method: "PATCH", json: { status } }),

  cancelOrder: (id: number) => request<OrderOut>(`/orders/${id}/cancel`, { method: "PATCH" }),

  // ------------------------------------------------------------------------
  // 10.8 Impact
  // ------------------------------------------------------------------------
  myImpact: (params: { from?: string; to?: string } = {}) =>
    request<ImpactSummaryOut>("/impact/me", { query: params as Query }),

  /** Public: rule 13.12 hides any wilaya with fewer than 3 contributors. */
  nationalImpact: (params: { from?: string; to?: string } = {}) =>
    request<NationalImpactOut>("/impact/national", { query: params as Query, anonymous: true }),

  offerImpact: (offerId: number) => request<ImpactReportOut>(`/impact/offers/${offerId}`),

  // ------------------------------------------------------------------------
  // 10.9 Administration
  // ------------------------------------------------------------------------
  adminUsers: (
    params: {
      role?: UserRole;
      is_active?: boolean;
      q?: string;
      page?: number;
      page_size?: number;
    } = {},
  ) => request<Page<AdminUserOut>>("/admin/users", { query: params as Query }),

  setUserActive: (id: string, is_active: boolean) =>
    request<AdminUserOut>(`/admin/users/${id}/active`, { method: "PATCH", json: { is_active } }),

  adminStats: () => request<AdminStatsOut>("/admin/stats"),

  verifyLabReport: (productId: number, verified: boolean) =>
    request<ProductOut>(`/admin/products/${productId}/verify-lab`, {
      method: "PATCH",
      json: { verified },
    }),
};

/**
 * Absolute URL of a stored listing photo.
 *
 * With Supabase configured the backend already returns a signed absolute URL;
 * on the local fallback it returns `/uploads/...`, which the API serves itself.
 */
/**
 * Where to find a listing's photo.
 *
 * A single listing (`POST /waste`, `GET /waste/{id}`) carries a ready
 * `image_url`; a list response carries only `image_path`, to keep the search
 * cheap. On the local storage fallback the object is served under
 * `/uploads/<bucket>/<path>`, which is exactly `image_path`, so a grid can
 * still show the photo. With Supabase configured that guess cannot be signed
 * here and the request 404s, which is why every <img> using this also sets an
 * onError fallback to the category picture.
 */
export function imageUrl(listing: {
  image_url?: string | null | undefined;
  image_path?: string | null | undefined;
}): string | null {
  const url = listing.image_url;
  if (url) return url.startsWith("http") ? url : `${API_URL}${url}`;
  const path = listing.image_path;
  if (!path) return null;
  return `${API_URL}/uploads/${path.replace(/^\/+/, "")}`;
}
