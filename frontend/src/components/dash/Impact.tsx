/**
 * The impact summary, shared by the supplier and the company (SRS 10.8).
 *
 * Rule 13.11: only transactions whose collection is `collected` *and* whose
 * waste entered a batch are counted — which is why a brand-new account reads
 * zero everywhere, and why the notes the API returns are printed as they are.
 */

import { Leaf, Recycle, Truck, Wallet } from "lucide-react";

import { Notice } from "@/components/dash/Badges";
import { StatCard } from "@/components/dash/DashLayout";
import type { ImpactSummaryOut } from "@/lib/api-types";
import { formatCo2, formatKg } from "@/lib/format";
import { company as t, notices } from "@/lib/texts";

export function ImpactStats({ summary }: { summary: ImpactSummaryOut }) {
  return (
    <div className="space-y-5">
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
          hint={notices.declarative}
          icon={Leaf}
        />
        <StatCard label={t.impact.co2} value={formatCo2(summary.transport_co2e_kg)} icon={Truck} />
      </div>

      {summary.notes.length > 0 && (
        <Notice tone="info">
          <ul className="space-y-1">
            {summary.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}
