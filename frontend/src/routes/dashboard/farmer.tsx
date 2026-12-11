import { createFileRoute } from "@tanstack/react-router";

import { RoleGate } from "@/components/dash/Guard";

export const Route = createFileRoute("/dashboard/farmer")({
  component: () => <RoleGate roles={["farmer"]} />,
});
