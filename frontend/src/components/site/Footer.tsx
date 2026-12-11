/**
 * The site footer: the lockup and what WasteToWorth is on the left, the same links
 * as the navbar on the right, the legal line under a rule.
 *
 * A light sage band, as in the mockup — the dark green belongs to the impact
 * section just above it, and two dark bands in a row would read as one.
 */

import { Link } from "@tanstack/react-router";

import { Logo } from "./Logo";
import { brand, site } from "@/lib/texts";

const links = [
  { to: "/", label: site.nav.home },
  { to: "/how-it-works", label: site.nav.howItWorks },
  { to: "/about", label: site.nav.about },
  { to: "/register", label: site.nav.register },
  { to: "/login", label: site.nav.login },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-border/70 bg-muted/60">
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <Logo markClassName="size-11" className="shrink-0" />
            <div className="hidden max-w-sm md:block">
              <p className="text-sm text-muted-foreground">{brand.tagline}</p>
              <p className="mt-1 text-xs text-muted-foreground/80">{brand.loop}</p>
            </div>
          </div>

          <ul className="flex flex-wrap items-center gap-x-7 gap-y-2">
            {links.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-sm font-medium text-foreground/70 transition-colors hover:text-primary"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-8 max-w-2xl text-sm text-muted-foreground">{site.footer.text}</p>

        <div className="mt-8 flex flex-col gap-2 border-t border-border/70 pt-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© 2026 {site.footer.legal}</p>
          <p>{site.footer.specNote}</p>
        </div>
      </div>
    </footer>
  );
}
