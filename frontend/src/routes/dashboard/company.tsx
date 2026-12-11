import { createFileRoute } from "@tanstack/react-router";

import { RoleGate } from "@/components/dash/Guard";

export const Route = createFileRoute("/dashboard/company")({
  component: () => <RoleGate roles={["company"]} />,
});
