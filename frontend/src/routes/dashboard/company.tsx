import { createFileRoute, useRouterState } from "@tanstack/react-router";

import { RoleGate } from "@/components/dash/Guard";
import { useCompanyOnboarding } from "@/lib/auth";

export const Route = createFileRoute("/dashboard/company")({
  component: CompanyLayout,
});

function CompanyLayout() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  // Not from the onboarding page itself, or leaving it would bounce back.
  useCompanyOnboarding(!path.startsWith("/dashboard/company/onboarding"));
  return <RoleGate roles={["company"]} />;
}
