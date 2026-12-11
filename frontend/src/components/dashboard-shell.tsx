"use client";

/**
 * Coquille commune aux trois espaces (fournisseur, entreprise, acheteur).
 * Sidebar sur desktop, barre de navigation en bas sur mobile.
 * Les liens sont des placeholders : les pages metier arrivent ensuite.
 *
 * Note : les icones sont designees par une cle (string) et non par le composant
 * lui-meme, car un layout serveur ne peut pas passer de fonction a un composant
 * client.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FlaskConical,
  Home,
  Leaf,
  LogOut,
  PackagePlus,
  Search,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Store,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { clearSession } from "@/lib/api";

const ICONS = {
  home: Home,
  leaf: Leaf,
  "package-plus": PackagePlus,
  wallet: Wallet,
  search: Search,
  flask: FlaskConical,
  sprout: Sprout,
  store: Store,
  sparkles: Sparkles,
  basket: ShoppingBasket,
} as const;

export type NavIcon = keyof typeof ICONS;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** Section pas encore implementee (affiche "bientot"). */
  soon?: boolean;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  nav: NavItem[];
  children: React.ReactNode;
}

export function DashboardShell({ title, subtitle, nav, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    clearSession();
    router.push("/login");
  }

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      {/* ---- Sidebar (desktop) ---- */}
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-6 py-5">
          <Link href="/" className="font-heading text-xl font-semibold">
            Circuvert
          </Link>
          <p className="mt-1 text-xs opacity-70">{title}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {nav.map(({ href, label, icon, soon }) => {
            const Icon = ICONS[icon];
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "opacity-80 hover:bg-sidebar-accent/60 hover:opacity-100"
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="flex-1">{label}</span>
                {soon && <span className="text-[10px] uppercase opacity-60">bientot</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm opacity-80 transition-colors hover:bg-sidebar-accent/60 hover:opacity-100"
          >
            <LogOut className="size-4" aria-hidden />
            Se deconnecter
          </button>
        </div>
      </aside>

      {/* ---- Contenu ---- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold text-primary">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="hidden md:inline-flex">
            <LogOut className="size-4" aria-hidden />
            Deconnexion
          </Button>
        </header>

        <main className="flex-1 px-6 py-6 pb-24 md:pb-6">{children}</main>
      </div>

      {/* ---- Bottom nav (mobile) ---- */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-sidebar-border bg-sidebar text-sidebar-foreground md:hidden">
        {nav.slice(0, 4).map(({ href, label, icon }) => {
          const Icon = ICONS[icon];
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-3 text-[11px] ${
                active ? "font-medium opacity-100" : "opacity-70"
              }`}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
