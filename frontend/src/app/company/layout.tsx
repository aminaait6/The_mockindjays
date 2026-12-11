import { DashboardShell, type NavItem } from "@/components/dashboard-shell";

const nav: NavItem[] = [
  { href: "/company", label: "Accueil", icon: "home" },
  { href: "/company/sourcing", label: "Sourcing", icon: "search", soon: true },
  { href: "/company/batches", label: "Production", icon: "flask", soon: true },
  { href: "/company/products", label: "Produits", icon: "sprout", soon: true },
];

export default function CompanyLayout({ children }: LayoutProps<"/company">) {
  return (
    <DashboardShell
      title="Espace entreprise"
      subtitle="Collectez la matiere premiere, produisez et vendez votre fertilisant."
      nav={nav}
    >
      {children}
    </DashboardShell>
  );
}
