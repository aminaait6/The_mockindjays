import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Bell, Bot, Factory, LayoutDashboard, Leaf, Network, Sprout, User, Wheat, ScanSearch, ShoppingBag } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { DemoNote } from "@/components/site/Cards";

const nav = [
  { group: "Dashboards", items: [
    { to: "/dashboard/supplier", label: "Supplier", icon: Wheat },
    { to: "/dashboard/company", label: "Transformation Co.", icon: Factory },
    { to: "/dashboard/buyer", label: "Fertilizer Buyer", icon: Sprout },
  ] },
  { group: "AI tools", items: [
    { to: "/ai/waste", label: "Waste Intelligence", icon: ScanSearch },
    { to: "/ai/matcher", label: "Circular Matcher", icon: Network },
    { to: "/ai/advisor", label: "Fertilizer Advisor", icon: Bot },
  ] },
  { group: "Operations", items: [
    { to: "/production", label: "Production", icon: Leaf },
    { to: "/fertilizers", label: "Marketplace", icon: ShoppingBag },
    { to: "/notifications", label: "Notifications", icon: Bell },
    { to: "/profile", label: "Profile", icon: User },
  ] },
] as const;

export function DashLayout({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-5 lg:flex">
        <Logo />
        <nav className="mt-8 flex-1 space-y-6 overflow-y-auto">
          {nav.map((g) => (
            <div key={g.group}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{g.group}</p>
              {g.items.map((i) => (
                <Link key={i.to} to={i.to} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground/75 hover:bg-sidebar-accent data-[status=active]:bg-primary data-[status=active]:text-primary-foreground">
                  <i.icon className="size-4" />{i.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <Link to="/" className="rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-primary">← Back to website</Link>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 px-5 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between"><Logo /><Link to="/notifications" aria-label="Notifications"><Bell className="size-5 text-primary" /></Link></div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {nav.flatMap((g) => g.items).map((i) => (
              <Link key={i.to} to={i.to} className="shrink-0 rounded-full border border-border px-3 py-1 text-xs data-[status=active]:bg-primary data-[status=active]:text-primary-foreground">{i.label}</Link>
            ))}
          </div>
        </header>
        <div className="mx-auto max-w-7xl p-5 md:p-8">
          <div className="mb-8 grid gap-4 sm:flex sm:items-end sm:justify-between">
            <div className="min-w-0">
              <DemoNote />
              <h1 className="mt-3 text-3xl font-semibold text-primary md:text-4xl">{title}</h1>
              {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="grid size-9 place-items-center rounded-full bg-accent/60 text-primary"><Icon className="size-4" /></span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold text-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-secondary">{hint}</p>}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-border bg-card p-6 shadow-soft ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
