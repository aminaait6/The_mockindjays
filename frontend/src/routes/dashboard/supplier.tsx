import { createFileRoute } from "@tanstack/react-router";

import { RoleGate } from "@/components/dash/Guard";

export const Route = createFileRoute("/dashboard/supplier")({
  component: () => <RoleGate roles={["supplier"]} />,
});
