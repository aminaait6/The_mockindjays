import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-bistre text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm text-primary-foreground/70">
            Building a circular agricultural economy in Algeria — from farm residues to local fertilizers.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-flax">Marketplace</h4>
          <ul className="space-y-2 text-sm text-primary-foreground/75">
            <li><Link to="/waste">Agricultural waste</Link></li>
            <li><Link to="/fertilizers">Fertilizers</Link></li>
            <li><Link to="/ai/matcher">AI Circular Matcher</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-flax">Company</h4>
          <ul className="space-y-2 text-sm text-primary-foreground/75">
            <li><Link to="/about">About us</Link></li>
            <li><Link to="/how-it-works">How it works</Link></li>
            <li><Link to="/register">Join DZ Circular</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-primary-foreground/10 py-5 text-center text-xs text-primary-foreground/50">
        © 2026 DZ Circular · Prototype with demo data
      </div>
    </footer>
  );
}
