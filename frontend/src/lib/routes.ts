/** Routage par role : partage entre le middleware et les pages d'auth. */

import type { UserRole } from "@/lib/types";

/** Espace par defaut de chaque role apres connexion. */
export const DASHBOARD_BY_ROLE: Record<UserRole, string> = {
  supplier: "/supplier",
  company: "/company",
  buyer: "/buyer",
  admin: "/company",
};

/** Prefixes d'URL proteges, et le role qui y a droit. */
export const PROTECTED_PREFIXES: Record<string, UserRole> = {
  "/supplier": "supplier",
  "/company": "company",
  "/buyer": "buyer",
};
