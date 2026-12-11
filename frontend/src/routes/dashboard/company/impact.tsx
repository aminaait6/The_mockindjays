/**
 * Impact (SRS 10.8): mine, the regional resource table, and the national one.
 *
 * The national dashboard hides any wilaya with fewer than 3 contributors
 * (rule 13.12), so an empty table is the expected answer on a small dataset —
 * the page prints the number hidden instead of pretending there is no data.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Globe2, MapPin } from "lucide-react";

import { Field, IndicativeBadge, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { ImpactStats } from "@/components/dash/Impact";
import { LoadingRows, LoadingStats, QueryState } from "@/components/dash/States";
import { api } from "@/lib/api";
import { formatKg, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/impact")({
  head: () => pageHead(t.impact.title, t.impact.subtitle),
  component: CompanyImpact,
});

function CompanyImpact() {
  const mine = useQuery({ queryKey: keys.impactMe(), queryFn: () => api.myImpact() });
  const regional = useQuery({
    queryKey: keys.regional(),
    queryFn: () => api.regionalResources(),
  });
  const national = useQuery({
    queryKey: keys.impactNational(),
    queryFn: () => api.nationalImpact(),
  });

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

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel
          title={t.impact.regionalTitle}
          description={t.impact.regionalSubtitle}
          action={<IndicativeBadge />}
        >
          <QueryState
            isPending={regional.isPending}
            error={regional.error}
            refetch={() => void regional.refetch()}
            loading={<LoadingRows rows={3} />}
          >
            {regional.data && (
              <>
                <Pill tone="info">{formatKg(regional.data.total_kg)}</Pill>
                {regional.data.items.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">{regional.data.note}</p>
                ) : (
                  <ul className="mt-4 divide-y divide-border">
                    {regional.data.items.map((row, index) => (
                      <li key={index} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="flex items-center gap-1.5 font-medium">
                            <MapPin className="size-4 text-secondary" />
                            {row.wilaya ?? "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{row.category}</p>
                        </div>
                        <dl className="mt-2 grid grid-cols-3 gap-2">
                          <Field label={fields.quantity}>{formatKg(row.total_kg)}</Field>
                          <Field label="Annonces">{String(row.listings)}</Field>
                          <Field label={fields.price}>
                            {formatPricePerKg(row.avg_price_dzd_per_kg)}
                          </Field>
                        </dl>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4">
                  <Notice tone="info">{regional.data.note}</Notice>
                </div>
              </>
            )}
          </QueryState>
        </Panel>

        <Panel title={t.impact.nationalTitle}>
          <QueryState
            isPending={national.isPending}
            error={national.error}
            refetch={() => void national.refetch()}
            loading={<LoadingRows rows={3} />}
          >
            {national.data && (
              <>
                {national.data.items.length === 0 ? (
                  <p className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Globe2 className="mt-0.5 size-4 shrink-0 text-secondary" />
                    {t.impact.nationalEmpty}
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {national.data.items.map((row, index) => (
                      <li key={index} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium">{row.wilaya ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{row.category ?? "—"}</p>
                        </div>
                        <dl className="mt-2 grid grid-cols-3 gap-2">
                          <Field label={t.impact.valorised}>
                            {formatKg(row.waste_valorised_kg)}
                          </Field>
                          <Field label={t.impact.diverted}>{formatKg(row.waste_diverted_kg)}</Field>
                          <Field label="Contributeurs">{String(row.contributors)}</Field>
                        </dl>
                      </li>
                    ))}
                  </ul>
                )}

                {national.data.hidden_wilayas > 0 && (
                  <div className="mt-4">
                    <Notice tone="info">
                      {t.impact.nationalHidden(national.data.hidden_wilayas)}
                    </Notice>
                  </div>
                )}

                {national.data.notes.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                    {national.data.notes.map((note) => (
                      <li key={note}>• {note}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </QueryState>
        </Panel>
      </div>
    </DashLayout>
  );
}
