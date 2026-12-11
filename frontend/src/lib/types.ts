/**
 * Types partages avec le backend FastAPI.
 * A mettre a jour des que les schemas Pydantic changent (voir checklist de PR).
 */

export type UserRole = "supplier" | "company" | "buyer" | "admin";

/** Roles qu'un visiteur peut choisir a l'inscription (admin est reserve). */
export const SELECTABLE_ROLES = ["supplier", "company", "buyer"] as const;
export type SelectableRole = (typeof SELECTABLE_ROLES)[number];

/** Libelles FR des roles, pour l'UI. */
export const ROLE_LABELS: Record<SelectableRole, string> = {
  supplier: "Agriculteur — je vends mes dechets",
  company: "Entreprise — je transforme en fertilisant",
  buyer: "Agriculteur — j'achete du fertilisant",
};

/** Correspond a app/schemas/auth.py::UserOut */
export interface User {
  id: string;
  email: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  wilaya_id: number | null;
  created_at: string;
}

/** Correspond a app/schemas/auth.py::TokenResponse */
export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

/** Correspond a app/schemas/auth.py::UserRegister */
export interface RegisterPayload {
  email: string;
  password: string;
  role: SelectableRole;
  full_name: string;
  phone?: string | null;
  wilaya_id?: number | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

/** Correspond a app/schemas/ref.py::WilayaOut */
export interface Wilaya {
  id: number;
  name_fr: string;
  name_ar: string;
  lat: number;
  lng: number;
}

/** Correspond a app/schemas/ref.py::WasteCategoryOut */
export interface WasteCategory {
  id: number;
  code: string;
  name_fr: string;
  typical_cn_min: number | null;
  typical_cn_max: number | null;
  source_ref: string | null;
}

/** Reponse de GET /health */
export interface HealthResponse {
  status: string;
  app: string;
  database: string;
  ai_configured: boolean;
}
