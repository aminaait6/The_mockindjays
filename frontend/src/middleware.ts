/**
 * Garde-fou de navigation base sur le cookie "role" (pose par saveSession()).
 *
 * - pas de cookie sur une zone protegee  -> /login
 * - cookie d'un autre role               -> redirige vers son propre espace
 *
 * Ce n'est qu'un confort d'UX : la vraie autorisation est faite par le backend
 * (require_role sur le JWT). Un cookie falsifie ne donne acces a aucune donnee.
 *
 * Next 16 renomme cette convention en "proxy" : le fichier fonctionne toujours
 * mais affiche un avertissement au build. Migration en une commande si on veut
 * s'en debarrasser :  npx @next/codemod@canary middleware-to-proxy .
 */

import { NextResponse, type NextRequest } from "next/server";

import { DASHBOARD_BY_ROLE, PROTECTED_PREFIXES } from "@/lib/routes";
import type { UserRole } from "@/lib/types";

function isKnownRole(value: string | undefined): value is UserRole {
  return value !== undefined && value in DASHBOARD_BY_ROLE;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const entry = Object.entries(PROTECTED_PREFIXES).find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!entry) return NextResponse.next();

  const [, requiredRole] = entry;
  const role = request.cookies.get("role")?.value;

  // Pas connecte : vers /login, en gardant la destination.
  if (!isKnownRole(role)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Connecte mais dans l'espace d'un autre role : vers son propre espace.
  // L'admin peut tout consulter.
  if (role !== requiredRole && role !== "admin") {
    return NextResponse.redirect(new URL(DASHBOARD_BY_ROLE[role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/supplier/:path*", "/company/:path*", "/buyer/:path*"],
};
