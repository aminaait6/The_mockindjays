import { createFileRoute, redirect } from "@tanstack/react-router";

/** Same as the index: anything deeper under the old role also moves. */
export const Route = createFileRoute("/dashboard/supplier/$")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/farmer", replace: true });
  },
});
