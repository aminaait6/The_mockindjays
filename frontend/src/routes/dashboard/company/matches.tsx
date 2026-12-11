/**
 * Matches (RF-E3, SRS 10.4) and the deposit radar (RF-E10).
 *
 * The ranking is indicative and says so. Each card shows the weighted score,
 * its four components, the distance, the estimated transport cost and the
 * explanation the engine produced — the criteria and parameters it used are
 * printed beside the list, because a score nobody can audit is worthless.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Network, Radar, Scale, Settings2, Truck } from "lucide-react";
import { useState } from "react";

import {
  BreakdownBars,
  Field,
  IndicativeBadge,
  Notice,
  Pill,
  ScoreRing,
} from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { OfferDialog } from "@/components/dash/OfferDialog";
import { EmptyState, LoadingCards, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiError } from "@/lib/api";
import type { MatchOut, MatchesOut } from "@/lib/api-types";
import { formatDZD, formatKg, formatKm } from "@/lib/format";
import { keys, useCategories } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/matches")({
  head: () => pageHead(t.matches.title, t.matches.subtitle),
  component: Matches,
});

function Matches() {
  const categories = useCategories();
  const [category, setCategory] = useState<string>("all");
  const [radius, setRadius] = useState("25");

  const matchParams = { limit: 20, ...(category === "all" ? {} : { category }) };
  const matches = useQuery({
    queryKey: keys.matches(matchParams),
    queryFn: () => api.matches(matchParams),
    retry: false,
  });

  const radarParams = {
    radius_km: Number(radius) || 25,
    ...(category === "all" ? {} : { category }),
  };
  const radar = useQuery({
    queryKey: keys.radar(radarParams),
    queryFn: () => api.radar(radarParams),
    retry: false,
  });

  const criteriaMissing = matches.error instanceof ApiError && matches.error.status === 409;

  return (
    <DashLayout
      title={t.matches.title}
      subtitle={t.matches.subtitle}
      actions={
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-11 w-56 rounded-full" aria-label={fields.category}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{ui.allCategories}</SelectItem>
            {(categories.data ?? []).map((item) => (
              <SelectItem key={item.code} value={item.code}>
                {item.name_fr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {criteriaMissing ? (
        <EmptyState
          icon={Settings2}
          title={t.matches.missingCriteria.title}
          text={t.matches.missingCriteria.text}
          action={{ label: t.matches.missingCriteria.cta, to: "/dashboard/account" }}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <QueryState
              isPending={matches.isPending}
              error={matches.error}
              refetch={() => void matches.refetch()}
              loading={<LoadingCards count={4} className="xl:grid-cols-2" />}
              isEmpty={(matches.data?.items.length ?? 0) === 0}
              empty={
                <EmptyState
                  icon={Network}
                  title={t.matches.empty.title}
                  text={t.matches.empty.text}
                  action={{ label: t.matches.empty.cta, to: "/dashboard/company/marketplace" }}
                />
              }
            >
              {matches.data && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="info">{ui.results(matches.data.total)}</Pill>
                    <IndicativeBadge />
                  </div>
                  <div className="grid gap-4 xl:grid-cols-2">
                    {matches.data.items.map((match) => (
                      <MatchCard key={match.listing_id} match={match} />
                    ))}
                  </div>
                  <Notice tone="info">{matches.data.disclaimer}</Notice>
                </>
              )}
            </QueryState>
          </div>

          <div className="space-y-6">
            {matches.data && <CriteriaPanel data={matches.data} />}

            <Panel title={t.matches.radarTitle} description={t.matches.radarSubtitle}>
              <div className="space-y-2">
                <Label htmlFor="radius">{t.matches.radarRadius}</Label>
                <Input
                  id="radius"
                  type="number"
                  min={1}
                  step={5}
                  value={radius}
                  onChange={(event) => setRadius(event.target.value)}
                  className="h-11 rounded-full px-5"
                />
              </div>

              <div className="mt-4">
                {(radar.data?.clusters.length ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">{t.matches.radarEmpty}</p>
                ) : (
                  <ul className="space-y-3">
                    {(radar.data?.clusters ?? []).map((cluster, index) => (
                      <li key={index} className="rounded-2xl bg-muted p-3">
                        <p className="flex items-center gap-2 font-medium">
                          <Radar className="size-4 text-secondary" />
                          {cluster.category}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatKg(cluster.total_kg)} ·{" "}
                          {t.matches.clusterListings(cluster.listings_count)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                {(radar.data?.alerts.length ?? 0) > 0 && (
                  <div className="mt-3">
                    <Notice tone="warning">
                      <ul className="space-y-1">
                        {(radar.data?.alerts ?? []).map((alert) => (
                          <li key={alert}>{alert}</li>
                        ))}
                      </ul>
                    </Notice>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </DashLayout>
  );
}

function CriteriaPanel({ data }: { data: MatchesOut }) {
  const parameters = Object.entries(data.parameters);

  return (
    <Panel title={t.matches.criteriaTitle}>
      <dl className="grid gap-4">
        <Field label={ui.allCategories}>
          <span className="flex flex-wrap gap-1.5">
            {data.criteria.accepted_categories.map((code) => (
              <Pill key={code} tone="neutral">
                {code}
              </Pill>
            ))}
          </span>
        </Field>
        <Field label={t.marketplace.minQty}>{formatKg(data.criteria.min_qty_kg)}</Field>
        <Field label={t.marketplace.radius}>{formatKm(data.criteria.max_distance_km)}</Field>
        <Field label={t.home.stock}>{formatKg(data.criteria.capacity_kg_month)}</Field>
      </dl>

      {!data.criteria.position_known && (
        <div className="mt-4">
          <Notice tone="warning">{t.matches.noPosition}</Notice>
        </div>
      )}

      {parameters.length > 0 && (
        <>
          <h3 className="mt-5 text-xs uppercase tracking-wider text-muted-foreground">
            {t.matches.parametersTitle}
          </h3>
          <dl className="mt-2 space-y-1 text-sm">
            {parameters.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3">
                <dt className="truncate text-muted-foreground">{key}</dt>
                <dd className="shrink-0 font-medium tabular-nums">
                  {typeof value === "object" ? JSON.stringify(value) : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Panel>
  );
}

function MatchCard({ match }: { match: MatchOut }) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-golden">
            {match.category}
          </p>
          <p className="mt-1 font-display text-lg font-semibold">{formatKg(match.quantity_kg)}</p>
          <p className="text-xs text-muted-foreground">{match.wilaya ?? "—"}</p>
        </div>
        <ScoreRing score={match.score} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin className="size-3.5 text-secondary" />
          {formatKm(match.distance_km)}
        </span>
        <span className="flex items-center gap-1">
          <Scale className="size-3.5 text-secondary" />
          {formatKg(match.quantity_kg)}
        </span>
        <span className="col-span-2 flex items-center gap-1">
          <Truck className="size-3.5 text-secondary" />
          {t.matches.transport} {formatDZD(match.est_transport_dzd)}
        </span>
      </div>

      <div className="mt-4">
        <BreakdownBars breakdown={match.breakdown} />
      </div>

      <p className="mt-4 rounded-2xl bg-muted p-3 text-sm">{match.explanation}</p>

      {match.flags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {match.flags.map((flag) => (
            <Pill key={flag} tone="warning">
              {flag}
            </Pill>
          ))}
        </div>
      )}

      <div className="mt-4">
        <OfferDialog
          listingId={match.listing_id}
          category={match.category}
          quantityKg={match.quantity_kg}
          wilaya={match.wilaya}
          trigger={<Button className="min-h-11 w-full rounded-full">{t.matches.offer}</Button>}
        />
      </div>
    </article>
  );
}
