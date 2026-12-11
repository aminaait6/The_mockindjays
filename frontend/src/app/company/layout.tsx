"use client";

import { useRouter } from "next/navigation";

import { clearSession } from "@/lib/api";

export default function CompanyLayout({ children }: LayoutProps<"/company">) {
  const router = useRouter();

  function handleLogout() {
    clearSession();
    router.push("/login");
  }

  return (
    <div>
      {/* TODO: UI */}
      <nav>
        <a href="/company">Accueil</a>
        <a href="/company/sourcing">Sourcing</a>
        <a href="/company/batches">Production</a>
        <a href="/company/products">Produits</a>
        <button type="button" onClick={handleLogout}>
          Se deconnecter
        </button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
