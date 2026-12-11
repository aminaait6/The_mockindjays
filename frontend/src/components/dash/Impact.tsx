/**
 * The impact summary, shared by the farmer and the company (SRS 10.8).
 *
 * Four figures and one line saying they are estimates — nothing else. Rule
 * 13.11 means a brand-new account reads zero everywhere, and the shortest
 * honest way to say "these are not measurements" is to say it once, quietly,
 * under the numbers. The longer caveats live on the pages that make a claim
 * about a specific transaction, where they are about something.
 */

import { Leaf, Recycle, Truck, Wallet } from "lucide-react";

import { StatCard } from "@/components/dash/DashLayout";
import type { ImpactSummaryOut } from "@/lib/api-types";
import { formatCo2, formatKg } from "@/lib/format";
import { company as t, notices } from "@/lib/texts";

export function ImpactStats({ summary }: { summary: ImpactSummaryOut }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t.impact.transactions}
          value={String(summary.transactions)}
          icon={Wallet}
        />
        <StatCard
          label={t.impact.valorised}
          value={formatKg(summary.waste_valorised_kg)}
          icon={Recycle}
        />
        <StatCard
          label={t.impact.diverted}
          value={formatKg(summary.waste_diverted_kg)}
          icon={Leaf}
        />
        <StatCard label={t.impact.co2} value={formatCo2(summary.transport_co2e_kg)} icon={Truck} />
      </div>

      <p className="text-xs text-muted-foreground">{notices.estimates}</p>
    </div>
  );
}
