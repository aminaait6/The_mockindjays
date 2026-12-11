import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { Checking } from "@/components/dash/Guard";
import { roleHome, useAuth } from "@/lib/auth";

/** /dashboard is a signpost: it sends each role to its own overview. */
export const Route = createFileRoute("/dashboard/")({
  component: DashboardIndex,
});

function DashboardIndex() {
  const { role, status } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === "authenticated" && role) void navigate({ to: roleHome[role], replace: true });
  }, [status, role, navigate]);

  return <Checking />;
}
