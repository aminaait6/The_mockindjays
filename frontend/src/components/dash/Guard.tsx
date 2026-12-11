/**
 * Route guards, as layout components.
 *
 * The session lives in localStorage, so it only exists on the client: the gate
 * shows a quiet "checking your session" screen during SSR and the first client
 * render, then either the page or a redirect. Not signed in goes to /login with
 * the wanted path; the wrong role goes to its own dashboard.
 */

import { Outlet } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

import { Logo } from "@/components/site/Logo";
import { useRequireRole } from "@/lib/auth";
import type { UserRole } from "@/lib/api-types";
import { auth } from "@/lib/texts";

export function Checking() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6">
      <Logo />
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {auth.guard.checking}
      </p>
    </div>
  );
}

/** `roles` omitted means "any signed-in user". */
export function RoleGate({ roles }: { roles?: UserRole[] }) {
  const { ready } = useRequireRole(roles);
  if (!ready) return <Checking />;
  return <Outlet />;
}
