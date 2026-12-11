import { DashboardShell, type NavItem } from "@/components/dashboard-shell";

const nav: NavItem[] = [
  { href: "/buyer", label: "Accueil", icon: "home" },
  { href: "/buyer/market", label: "Catalogue", icon: "store", soon: true },
  { href: "/buyer/advisor", label: "Conseil IA", icon: "sparkles", soon: true },
  { href: "/buyer/orders", label: "Commandes", icon: "basket", soon: true },
];

export default function BuyerLayout({ children }: LayoutProps<"/buyer">) {
  return (
    <DashboardShell
      title="Espace acheteur"
      subtitle="Trouvez le fertilisant adapte a votre culture et a votre sol."
      nav={nav}
    >
      {children}
    </DashboardShell>
  );
}
