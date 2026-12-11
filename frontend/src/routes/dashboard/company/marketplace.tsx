import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Old URL. "Matière disponible" and "Correspondances" became one page: the
 * listings worth buying, with the filters that used to live here on top.
 */
export const Route = createFileRoute("/dashboard/company/marketplace")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/company/matches", replace: true });
  },
});
