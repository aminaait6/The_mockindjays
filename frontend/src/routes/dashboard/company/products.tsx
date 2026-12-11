import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old URL. "Mes produits" is now the second tab of the production page. */
export const Route = createFileRoute("/dashboard/company/products")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/company/production", replace: true });
  },
});
