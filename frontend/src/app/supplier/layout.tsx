"use client";

import { useRouter } from "next/navigation";

import { clearSession } from "@/lib/api";

export default function SupplierLayout({ children }: LayoutProps<"/supplier">) {
  const router = useRouter();

  function handleLogout() {
    clearSession();
    router.push("/login");
  }

  return (
    <div>
      {/* TODO: UI */}
      <nav>
        <a href="/supplier">Accueil</a>
        <a href="/supplier/listings">Mes annonces</a>
        <a href="/supplier/new">Publier</a>
        <a href="/supplier/offers">Offres recues</a>
        <button type="button" onClick={handleLogout}>
          Se deconnecter
        </button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
