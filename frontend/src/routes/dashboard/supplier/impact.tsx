import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { DashLayout } from "@/components/dash/DashLayout";
import { ImpactStats } from "@/components/dash/Impact";
import { LoadingStats, QueryState } from "@/components/dash/States";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { supplier as t } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/supplier/impact")({
  head: () => pageHead(t.impact.title, t.impact.subtitle),
  component: SupplierImpact,
});

function SupplierImpact() {
  const query = useQuery({ queryKey: keys.impactMe(), queryFn: () => api.myImpact() });

  return (
    <DashLayout title={t.impact.title} subtitle={t.impact.subtitle}>
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingStats />}
      >
        {query.data && <ImpactStats summary={query.data} />}
      </QueryState>
    </DashLayout>
  );
}
