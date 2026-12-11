/**
 * The public navbar: five links, no tool.
 *
 * Everything functional lives behind the sign-in, inside the dashboards, so
 * the public site stays what a visitor needs — what GHALLA is, how it works,
 * and a way in. A signed-in visitor gets a shortcut back to their own space.
 */

import { Link } from "@tanstack/react-router";
import { LayoutDashboard, Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./Logo";
import { roleHome, useAuth } from "@/lib/auth";
import { site } from "@/lib/texts";

const links = [
  { to: "/", label: site.nav.home },
  { to: "/how-it-works", label: site.nav.howItWorks },
  { to: "/about", label: site.nav.about },
] as const;

export function Navbar() {
  const { status, role } = useAuth();
  const signedIn = status === "authenticated" && role;

  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full border border-border/70 bg-card/85 px-4 py-2.5 shadow-soft backdrop-blur-md">
        <Logo />
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                activeOptions={{ exact: true }}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground/75 transition-colors hover:text-primary data-[status=active]:bg-accent/60 data-[status=active]:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          {signedIn ? (
            <Button asChild className="hidden rounded-full px-5 sm:inline-flex">
              <Link to={roleHome[role]}>
                <LayoutDashboard className="size-4" /> {site.nav.dashboard}
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex">
                <Link to="/login">{site.nav.login}</Link>
              </Button>
              <Button asChild className="hidden rounded-full px-5 sm:inline-flex">
                <Link to="/register">{site.nav.register}</Link>
              </Button>
            </>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full lg:hidden"
                aria-label={site.nav.openMenu}
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent className="bg-background">
              <SheetTitle className="px-4 pt-4">
                <Logo />
              </SheetTitle>
              <div className="flex flex-col gap-1 p-4">
                {links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="rounded-xl px-3 py-3 font-medium hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                ))}
                {signedIn ? (
                  <Button asChild className="mt-3 rounded-full">
                    <Link to={roleHome[role]}>{site.nav.dashboard}</Link>
                  </Button>
                ) : (
                  <>
                    <Link to="/login" className="rounded-xl px-3 py-3 font-medium hover:bg-muted">
                      {site.nav.login}
                    </Link>
                    <Button asChild className="mt-3 rounded-full">
                      <Link to="/register">{site.nav.register}</Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
