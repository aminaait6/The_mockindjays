import { Link } from "@tanstack/react-router";

import { Logo } from "./Logo";
import { brand, site } from "@/lib/texts";

export function Footer() {
  return (
    <footer className="bg-bistre text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm text-primary-foreground/70">{site.footer.text}</p>
          <p className="mt-4 text-xs text-primary-foreground/50">{brand.loop}</p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-flax">{site.footer.platform}</h4>
          <ul className="space-y-2 text-sm text-primary-foreground/75">
            <li>
              <Link to="/how-it-works">{site.nav.howItWorks}</Link>
            </li>
            <li>
              <Link to="/register">{site.nav.register}</Link>
            </li>
            <li>
              <Link to="/login">{site.nav.login}</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-flax">{site.footer.about}</h4>
          <ul className="space-y-2 text-sm text-primary-foreground/75">
            <li>
              <Link to="/about">{site.nav.about}</Link>
            </li>
          </ul>
          <p className="mt-4 text-xs text-primary-foreground/50">{site.footer.specNote}</p>
        </div>
      </div>
      <div className="border-t border-primary-foreground/10 py-5 text-center text-xs text-primary-foreground/50">
        © 2026 {site.footer.legal}
      </div>
    </footer>
  );
}
