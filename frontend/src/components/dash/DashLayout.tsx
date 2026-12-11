/**
 * The one dashboard shell, shared by the four roles.
 *
 * Sidebar on desktop, bottom navigation on mobile — farmers use phones, so the
 * primary pages of the current role are always one thumb away. The navigation
 * is derived from the signed-in role, so a screen never offers a page the API
 * would refuse.
 */

import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Beaker,
  CircleUser,
  ClipboardList,
  Factory,
  FlaskConical,
  Handshake,
  LayoutDashboard,
  Leaf,
  LogOut,
  Network,
  Package,
  PlusCircle,
  ScanSearch,
  ShoppingBag,
  Sprout,
  Store,
  Users,
  Wheat,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Pill } from "@/components/dash/Badges";
import { useAuth } from "@/lib/auth";
import { account, auth, dash, roleShort, ui } from "@/lib/texts";
import type { UserRole } from "@/lib/api-types";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: ComponentType<{ className?: string }> };

/** Order matters: the first four show in the mobile bottom bar. */
const navByRole: Record<UserRole, NavItem[]> = {
  supplier: [
    { to: "/dashboard/supplier", label: dash.nav.supplier.home, icon: LayoutDashboard },
    { to: "/dashboard/supplier/new", label: dash.nav.supplier.newListing, icon: PlusCircle },
    { to: "/dashboard/supplier/listings", label: dash.nav.supplier.listings, icon: Wheat },
    { to: "/dashboard/supplier/offers", label: dash.nav.supplier.offers, icon: Handshake },
    { to: "/dashboard/supplier/impact", label: dash.nav.supplier.impact, icon: Leaf },
  ],
  company: [
    { to: "/dashboard/company", label: dash.nav.company.home, icon: LayoutDashboard },
    { to: "/dashboard/company/matches", label: dash.nav.company.matches, icon: Network },
    { to: "/dashboard/company/marketplace", label: dash.nav.company.marketplace, icon: ScanSearch },
    { to: "/dashboard/company/production", label: dash.nav.company.production, icon: Factory },
    { to: "/dashboard/company/offers", label: dash.nav.company.offers, icon: Handshake },
    { to: "/dashboard/company/products", label: dash.nav.company.products, icon: Package },
    { to: "/dashboard/company/orders", label: dash.nav.company.orders, icon: ClipboardList },
    { to: "/dashboard/company/impact", label: dash.nav.company.impact, icon: Leaf },
  ],
  buyer: [
    { to: "/dashboard/buyer", label: dash.nav.buyer.home, icon: LayoutDashboard },
    { to: "/dashboard/buyer/advisor", label: dash.nav.buyer.advisor, icon: Sprout },
    { to: "/dashboard/buyer/catalog", label: dash.nav.buyer.catalog, icon: Store },
    { to: "/dashboard/buyer/orders", label: dash.nav.buyer.orders, icon: ShoppingBag },
    { to: "/dashboard/buyer/soil", label: dash.nav.buyer.soil, icon: Beaker },
  ],
  admin: [
    { to: "/dashboard/admin", label: dash.nav.admin.home, icon: BarChart3 },
    { to: "/dashboard/admin/users", label: dash.nav.admin.users, icon: Users },
    { to: "/dashboard/admin/lab", label: dash.nav.admin.lab, icon: FlaskConical },
  ],
};

export function roleNav(role: UserRole | null): NavItem[] {
  return role ? navByRole[role] : [];
}

const linkClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground/75 transition-colors hover:bg-sidebar-accent data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

function UserMenu() {
  const { user, role, logout } = useAuth();
  if (!user || !role) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto w-full justify-start gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-sidebar-accent"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <CircleUser className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{user.full_name}</span>
            <span className="block truncate text-xs text-muted-foreground">{roleShort[role]}</span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 rounded-2xl">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span className="truncate">{user.full_name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          <Pill tone="info" className="mt-1 w-fit">
            {roleShort[role]}
          </Pill>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/dashboard/account">
            <CircleUser className="size-4" /> {account.title}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/">{ui.backToSite}</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
          <LogOut className="size-4" /> {auth.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DashLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { role } = useAuth();
  const items = roleNav(role);
  const bottom = items.slice(0, 4);

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-5 lg:flex">
        <Logo />
        <nav className="mt-8 flex-1 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to.split("/").length <= 3 }}
              className={linkClass}
            >
              <item.icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 border-t border-sidebar-border pt-3">
          <UserMenu />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <Logo />
          <div className="w-44">
            <UserMenu />
          </div>
        </header>

        <div className="mx-auto max-w-7xl p-4 pb-28 md:p-8 lg:pb-8">
          <div className="mb-7 grid gap-4 sm:flex sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold text-primary md:text-4xl">
                {title}
              </h1>
              {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
          </div>
          {children}
        </div>

        {/* Bottom navigation: large touch targets, four destinations maximum. */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-4">
            {bottom.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.to.split("/").length <= 3 }}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium text-muted-foreground",
                    "data-[status=active]:text-primary",
                  )}
                >
                  <item.icon className="size-5" />
                  <span className="line-clamp-1 text-center">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string | undefined;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/60 text-primary">
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold text-foreground md:text-3xl">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-secondary">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className = "",
  description,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
  description?: string | undefined;
}) {
  return (
    <section
      className={`rounded-3xl border border-border bg-card p-5 shadow-soft md:p-6 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold md:text-xl">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The "what to do next" card of every overview page. */
export function NextStep({
  title,
  text,
  cta,
  to,
  icon: Icon = Sprout,
}: {
  title: string;
  text: string;
  cta: string;
  to: string;
  icon?: ComponentType<{ className?: string }> | undefined;
}) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-flax-gradient p-5 shadow-soft">
      <span className="grid size-10 place-items-center rounded-full bg-card text-primary">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-3 font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">{text}</p>
      <Button asChild className="mt-4 w-fit rounded-full">
        <Link to={to}>{cta}</Link>
      </Button>
    </article>
  );
}
