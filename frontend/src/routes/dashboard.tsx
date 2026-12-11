import { createFileRoute } from "@tanstack/react-router";

import { RoleGate } from "@/components/dash/Guard";

/** Everything under /dashboard needs a session; each role adds its own gate. */
export const Route = createFileRoute("/dashboard")({
  component: () => <RoleGate />,
});
