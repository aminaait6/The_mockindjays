/**
 * Impact (SRS 10.8): the company's own four figures, and nothing else.
 *
 * The regional resource table and the national dashboard used to sit under
 * them. Both are about the country, not about this company, and the national
 * one is empty on a pilot dataset anyway (rule 13.12 hides any wilaya with
 * fewer than three contributors) — a page of explanations around an empty
 * table is worse than not showing it.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { DashLayout } from "@/components/dash/DashLayout";
import { ImpactStats } from "@/components/dash/Impact";
import { LoadingStats, QueryState } from "@/components/dash/States";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/impact")({
  head: () => pageHead(t.impact.title, t.impact.subtitle),
  component: CompanyImpact,
});

function CompanyImpact() {
  const mine = useQuery({ queryKey: keys.impactMe(), queryFn: () => api.myImpact() });

  return (
    <DashLayout title={t.impact.title} subtitle={t.impact.subtitle}>
      <QueryState
        isPending={mine.isPending}
        error={mine.error}
        refetch={() => void mine.refetch()}
        loading={<LoadingStats />}
      >
        {mine.data && <ImpactStats summary={mine.data} />}
      </QueryState>
    </DashLayout>
  );
}
