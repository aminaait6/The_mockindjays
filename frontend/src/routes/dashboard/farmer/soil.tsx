import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Old URL. The soil form is gone: the advisor answers without a profile, and
 * uses one that was saved earlier if the account has it.
 */
export const Route = createFileRoute("/dashboard/farmer/soil")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/farmer/advisor", replace: true });
  },
});
