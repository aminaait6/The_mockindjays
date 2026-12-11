import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Old URL. The supplier and buyer roles merged into one `farmer`, so every
 * link, bookmark and QR code that still points here lands on the farmer
 * dashboard instead of a 404. See docs/decisions.md.
 */
export const Route = createFileRoute("/dashboard/supplier/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/farmer", replace: true });
  },
});
