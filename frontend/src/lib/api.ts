/**
 * Client HTTP minimal vers l'API Circuvert.
 *
 * - base URL : NEXT_PUBLIC_API_URL
 * - ajoute automatiquement le token Bearer stocke dans localStorage
 * - leve une ApiError portant le "detail" renvoye par FastAPI
 */

import type {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  User,
  WasteCategory,
  Wilaya,
} from "@/lib/types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:8000";

const TOKEN_KEY = "circuvert_token";
const USER_KEY = "circuvert_user";
const ROLE_COOKIE = "role";

/** Erreur d'API portant le code HTTP et le message du backend. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Session (localStorage + cookie "role" lu par le middleware)         */
/* ------------------------------------------------------------------ */

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

/** Enregistre la session : token + user en localStorage, role en cookie. */
export function saveSession(session: TokenResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, session.access_token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
  // Cookie lisible par src/middleware.ts (24h, comme le JWT).
  document.cookie = `${ROLE_COOKIE}=${session.user.role}; path=/; max-age=${60 * 60 * 24}; samesite=lax`;
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  document.cookie = `${ROLE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/* ------------------------------------------------------------------ */
/* Fetch helper                                                        */
/* ------------------------------------------------------------------ */

type ApiOptions = Omit<RequestInit, "body"> & {
  /** Corps JSON (serialise automatiquement). */
  json?: unknown;
  /** Mettre a false pour une requete publique. */
  auth?: boolean;
};

/**
 * Appelle l'API et renvoie le JSON type.
 * @throws ApiError si la reponse n'est pas 2xx.
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { json, auth = true, headers, ...rest } = options;

  const finalHeaders = new Headers(headers);
  if (json !== undefined) finalHeaders.set("Content-Type", "application/json");

  if (auth) {
    const token = getToken();
    if (token) finalHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });

  if (!response.ok) {
    throw new ApiError(response.status, await extractDetail(response));
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Extrait le champ "detail" de FastAPI (string, liste de validation, ou fallback). */
async function extractDetail(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = (body as { detail?: unknown }).detail;

    if (typeof detail === "string") return detail;

    // Erreurs de validation 422 : [{ loc, msg, type }, ...]
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => (item as { msg?: string }).msg)
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) return messages.join(" · ");
    }
  } catch {
    // corps vide ou non-JSON
  }
  return `Erreur ${response.status} — reessayez.`;
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                           */
/* ------------------------------------------------------------------ */

export const authApi = {
  register: (payload: RegisterPayload) =>
    api<TokenResponse>("/api/v1/auth/register", { method: "POST", json: payload, auth: false }),

  login: (payload: LoginPayload) =>
    api<TokenResponse>("/api/v1/auth/login", { method: "POST", json: payload, auth: false }),

  me: () => api<User>("/api/v1/auth/me"),
};

export const refApi = {
  wilayas: () => api<Wilaya[]>("/api/v1/ref/wilayas", { auth: false }),
  wasteCategories: () => api<WasteCategory[]>("/api/v1/ref/waste-categories", { auth: false }),
};
