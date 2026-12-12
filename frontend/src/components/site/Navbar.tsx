/**
 * The public navbar: three links, no tool.
 *
 * Everything functional lives behind the sign-in, inside the dashboards, so
 * the public site stays what a visitor needs — what WasteToWorth is, how it works,
 * and a way in. A signed-in visitor gets a shortcut back to their own space.
 *
 * The bar is a solid band rather than a floating pill, as in the mockup. It
 * stays fixed, as it was before, so every other page keeps the top spacing it
 * already allows for.
 */

import { Link } from "@tanstack/react-router";
import { LayoutDashboard, Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LanguageSwitch } from "@/components/site/LanguageSwitch";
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
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-cream/95 backdrop-blur-md">
      {/* Three columns from lg, with equal outer tracks: the links stay on
          the page's centre line whatever the width of the lockup and the
          buttons around them. Flex below that, where the links are in the
          sheet instead. */}
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:h-20 md:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Logo />

        <ul className="hidden items-center justify-center gap-8 lg:flex">
          {links.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                activeOptions={{ exact: true }}
                className="text-sm font-medium text-foreground/70 transition-colors hover:text-primary data-[status=active]:font-semibold data-[status=active]:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 lg:justify-self-end">
          <LanguageSwitch className="hidden lg:inline-flex" />
          {signedIn ? (
            <Button asChild className="hidden rounded-full px-6 sm:inline-flex">
              <Link to={roleHome[role]}>
                <LayoutDashboard className="size-4" /> {site.nav.dashboard}
              </Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                className="hidden rounded-full text-sm font-medium sm:inline-flex"
              >
                <Link to="/login">{site.nav.login}</Link>
              </Button>
              <Button asChild className="hidden rounded-full px-6 sm:inline-flex">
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
                <LanguageSwitch className="mt-4 self-start" />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
