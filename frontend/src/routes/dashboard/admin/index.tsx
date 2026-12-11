/**
 * Platform statistics (RF-AD3).
 *
 * Every group arrives as a plain {key: count} map keyed by role or status, so
 * the page translates the keys it knows and prints the rest as they came
 * rather than hiding a counter it has no label for. The API's own note about
 * what these numbers do and do not mean is printed verbatim.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Boxes, FlaskConical, Users } from "lucide-react";

import { Notice } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { LoadingStats, QueryState } from "@/components/dash/States";
import { api } from "@/lib/api";
import { formatKg, formatNumber } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import {
  admin as t,
  batchStatusLabels,
  collectionStatusLabels,
  listingStatusLabels,
  offerStatusLabels,
  orderStatusLabels,
  roleLabels,
} from "@/lib/texts";

/** Keys the API can return, across every group. */
const LABELS: Record<string, string> = {
  ...roleLabels,
  ...listingStatusLabels,
  ...offerStatusLabels,
  ...batchStatusLabels,
  ...orderStatusLabels,
  collected: collectionStatusLabels.collected,
  total: t.stats.total,
  active: "Actifs",
  suspended: "Suspendus",
  kg_published: "kg publies",
  lab_verified: "PV verifies",
  lab_pending: "PV en attente",
  valorised: "Valorise",
  diverted: "Detourne",
};

export const Route = createFileRoute("/dashboard/admin/")({
  head: () => pageHead(t.stats.title, t.stats.subtitle),
  component: AdminStats,
});

function AdminStats() {
  const query = useQuery({ queryKey: keys.adminStats(), queryFn: () => api.adminStats() });

  return (
    <DashLayout title={t.stats.title} subtitle={t.stats.subtitle}>
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingStats />}
      >
        {query.data && (
          <>
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              <Counters title={t.stats.users} data={query.data.users} icon={Users} />
              <Counters title={t.stats.listings} data={query.data.listings} icon={Boxes} />
              <Counters title={t.stats.offers} data={query.data.offers} icon={Boxes} />
              <Counters title={t.stats.batches} data={query.data.batches} icon={FlaskConical} />
              <Counters title={t.stats.products} data={query.data.products} icon={Boxes} />
              <Counters title={t.stats.orders} data={query.data.orders} icon={Boxes} />
              <Counters title={t.stats.waste} data={query.data.waste_kg} kg icon={Boxes} />
            </div>

            <div className="mt-6">
              <Notice tone="info">{query.data.note}</Notice>
            </div>
          </>
        )}
      </QueryState>
    </DashLayout>
  );
}

function Counters({
  title,
  data,
  kg = false,
}: {
  title: string;
  data: Record<string, number>;
  kg?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const rows = Object.entries(data);

  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <dl className="space-y-2">
          {rows.map(([key, value]) => (
            <div key={key} className="flex items-baseline justify-between gap-3">
              <dt className="text-sm text-muted-foreground">{LABELS[key] ?? key}</dt>
              <dd className="font-display text-lg font-semibold tabular-nums">
                {kg ? formatKg(value) : formatNumber(value, 0)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}
