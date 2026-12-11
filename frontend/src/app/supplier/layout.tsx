import { DashboardShell, type NavItem } from "@/components/dashboard-shell";

const nav: NavItem[] = [
  { href: "/supplier", label: "Accueil", icon: "home" },
  { href: "/supplier/listings", label: "Mes annonces", icon: "leaf", soon: true },
  { href: "/supplier/new", label: "Publier", icon: "package-plus", soon: true },
  { href: "/supplier/offers", label: "Offres recues", icon: "wallet", soon: true },
];

export default function SupplierLayout({ children }: LayoutProps<"/supplier">) {
  return (
    <DashboardShell
      title="Espace fournisseur"
      subtitle="Vendez vos dechets agricoles aux entreprises de transformation."
      nav={nav}
    >
      {children}
    </DashboardShell>
  );
}
