"use client";

import { useRouter } from "next/navigation";

import { clearSession } from "@/lib/api";

export default function BuyerLayout({ children }: LayoutProps<"/buyer">) {
  const router = useRouter();

  function handleLogout() {
    clearSession();
    router.push("/login");
  }

  return (
    <div>
      {/* TODO: UI */}
      <nav>
        <a href="/buyer">Accueil</a>
        <a href="/buyer/market">Catalogue</a>
        <a href="/buyer/advisor">Conseil IA</a>
        <a href="/buyer/orders">Commandes</a>
        <button type="button" onClick={handleLogout}>
          Se deconnecter
        </button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
