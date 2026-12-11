import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Old URL. The catalogue is gone: a farmer reaches a product through the
 * advisor, which ranks the same products and says why.
 */
export const Route = createFileRoute("/dashboard/farmer/catalog")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/farmer/advisor", replace: true });
  },
});
