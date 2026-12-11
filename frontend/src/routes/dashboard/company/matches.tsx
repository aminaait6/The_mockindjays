/**
 * Matches (RF-E3, SRS 10.4): the open listings worth buying, and the filters.
 *
 * This page used to be two — a scored list here and an unscored "matière
 * disponible" next door, with its own filters. One list with filters on top
 * says the same thing without asking the company which of two screens it
 * wants.
 *
 * The ranking is indicative and says so. Each card shows the weighted score,
 * its four components, the distance, the estimated transport cost and the
 * explanation the engine produced, because a score nobody can audit is
 * worthless.
 *
 * `GET /matches` takes only a `limit` and a `category`, so category is the
 * one filter the server applies; distance, score and wilaya are applied here,
 * over the page the server returned. That page is capped at the API's maximum
 * of 100, which is far more than the pilot produces — if it ever fills, the
 * filtering would be over a truncated list and the endpoint needs the
 * parameters instead.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Network, Radar, Scale, Settings2, Tag, Truck } from "lucide-react";
import { useMemo, useState } from "react";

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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { api, ApiError, PAGE_SIZE } from "@/lib/api";
import type { ListingOut, MatchOut, MatchesOut } from "@/lib/api-types";
import { formatDZD, formatKg, formatKm, formatPricePerKg } from "@/lib/format";
import { keys, useCategories, useCategoryLabel, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, ui } from "@/lib/texts";

/** The API's own ceiling on `limit`. */
const MATCH_LIMIT = 100;
/** Slider ceiling when the company has not set a collection radius. */
const FALLBACK_RADIUS_KM = 200;

export const Route = createFileRoute("/dashboard/company/matches")({
  head: () => pageHead(t.matches.title, t.matches.subtitle),
  component: Matches,
});

function Matches() {
  const categories = useCategories();
  const wilayas = useWilayas();

  const [category, setCategory] = useState("all");
  const [wilaya, setWilaya] = useState("all");
  const [maxDistance, setMaxDistance] = useState<number | null>(null);
  const [minScore, setMinScore] = useState(0);

  const matchParams = {
    limit: MATCH_LIMIT,
    ...(category === "all" ? {} : { category }),
  };
  const matches = useQuery({
    queryKey: keys.matches(matchParams),
    queryFn: () => api.matches(matchParams),
    retry: false,
  });

  // The matcher does not return the asking price, so the open listings are
  // read alongside and joined on the listing id.
  const listingParams = { status: "open" as const, page_size: PAGE_SIZE };
  const listings = useQuery({
    queryKey: keys.listingSearch(listingParams),
    queryFn: () => api.searchListings(listingParams),
  });
  const byId = useMemo(() => {
    const map = new Map<number, ListingOut>();
    for (const listing of listings.data?.items ?? []) map.set(listing.id, listing);
    return map;
  }, [listings.data]);

  const criteriaMissing = matches.error instanceof ApiError && matches.error.status === 409;
  const radiusKm = matches.data?.criteria.max_distance_km ?? FALLBACK_RADIUS_KM;
  // Unset means "the whole radius": the slider starts wide open, never at 0.
  const distance = maxDistance ?? radiusKm;

  const all = matches.data?.items ?? [];
  const shown = all.filter((match) => {
    if (match.score * 100 < minScore) return false;
    if (match.distance_km != null && match.distance_km > distance) return false;
    if (wilaya !== "all" && match.wilaya !== wilaya) return false;
    return true;
  });
  const hidden = all.length - shown.length;

  function reset() {
    setCategory("all");
    setWilaya("all");
    setMaxDistance(null);
    setMinScore(0);
  }

  if (criteriaMissing) {
    return (
      <DashLayout title={t.matches.title} subtitle={t.matches.subtitle}>
        <Notice tone="warning" title={t.matches.missingCriteria.title}>
          <p>{t.matches.missingCriteria.text}</p>
          <p className="mt-3">
            <Button asChild className="min-h-11 rounded-full">
              <Link to="/dashboard/company/onboarding">{t.matches.missingCriteria.cta}</Link>
            </Button>
          </p>
        </Notice>
      </DashLayout>
    );
  }

  return (
    <DashLayout title={t.matches.title} subtitle={t.matches.subtitle}>
      <Panel
        title={t.matches.filtersTitle}
        action={
          <Button variant="ghost" size="sm" className="rounded-full" onClick={reset}>
            {ui.reset}
          </Button>
        }
      >
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">{t.matches.maxDistance}</span>
              <span className="text-sm font-medium tabular-nums">{formatKm(distance)}</span>
            </div>
            <Slider
              aria-label={t.matches.maxDistance}
              min={0}
              max={Math.ceil(radiusKm)}
              step={5}
              value={[distance]}
              onValueChange={([value]) => setMaxDistance(value ?? radiusKm)}
            />
            <p className="text-xs text-muted-foreground">
              {t.matches.maxDistanceHint(formatKm(radiusKm))}
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">{t.matches.minScore}</span>
              <span className="text-sm font-medium tabular-nums">{minScore} %</span>
            </div>
            <Slider
              aria-label={t.matches.minScore}
              min={0}
              max={100}
              step={5}
              value={[minScore]}
              onValueChange={([value]) => setMinScore(value ?? 0)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">{t.marketplace.category}</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="category" className="h-11 rounded-full px-5">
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="wilaya">{t.marketplace.wilaya}</Label>
            <Select value={wilaya} onValueChange={setWilaya}>
              <SelectTrigger id="wilaya" className="h-11 rounded-full px-5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{ui.allWilayas}</SelectItem>
                {(wilayas.data ?? []).map((item) => (
                  <SelectItem key={item.code} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <QueryState
            isPending={matches.isPending}
            error={matches.error}
            refetch={() => void matches.refetch()}
            loading={<LoadingCards count={4} className="xl:grid-cols-2" />}
            isEmpty={shown.length === 0}
            empty={
              <EmptyState
                icon={Network}
                title={t.matches.empty.title}
                text={t.matches.empty.text}
                action={{ label: t.matches.empty.cta, onClick: reset }}
              />
            }
          >
            {matches.data && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="info">{ui.results(shown.length)}</Pill>
                  {hidden > 0 && <Pill tone="neutral">{t.matches.filteredOut(hidden)}</Pill>}
                  <IndicativeBadge />
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                  {shown.map((match) => (
                    <MatchCard
                      key={match.listing_id}
                      match={match}
                      listing={byId.get(match.listing_id)}
                    />
                  ))}
                </div>
                <Notice tone="info">{matches.data.disclaimer}</Notice>
              </>
            )}
          </QueryState>
        </div>

        <div className="space-y-6">
          {matches.data && <CriteriaPanel data={matches.data} />}
          <RadarPanel category={category} />
        </div>
      </div>
    </DashLayout>
  );
}

function RadarPanel({ category }: { category: string }) {
  const categoryLabel = useCategoryLabel();
  const [radius, setRadius] = useState(25);
  const params = { radius_km: radius, ...(category === "all" ? {} : { category }) };
  const radar = useQuery({
    queryKey: keys.radar(params),
    queryFn: () => api.radar(params),
    retry: false,
  });

  return (
    <Panel title={t.matches.radarTitle} description={t.matches.radarSubtitle}>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{t.matches.radarRadius}</span>
          <span className="text-sm font-medium tabular-nums">{formatKm(radius)}</span>
        </div>
        <Slider
          aria-label={t.matches.radarRadius}
          min={5}
          max={200}
          step={5}
          value={[radius]}
          onValueChange={([value]) => setRadius(value ?? 25)}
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
                  {categoryLabel(cluster.category)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatKg(cluster.total_kg)} · {t.matches.clusterListings(cluster.listings_count)}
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
  );
}

function CriteriaPanel({ data }: { data: MatchesOut }) {
  const categoryLabel = useCategoryLabel();
  return (
    <Panel
      title={t.matches.criteriaTitle}
      action={
        <Button variant="ghost" size="sm" className="rounded-full" asChild>
          <Link to="/dashboard/company/onboarding">
            <Settings2 className="size-4" />
          </Link>
        </Button>
      }
    >
      <dl className="grid gap-4">
        <Field label={ui.allCategories}>
          <span className="flex flex-wrap gap-1.5">
            {data.criteria.accepted_categories.map((code) => (
              <Pill key={code} tone="neutral">
                {categoryLabel(code)}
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
    </Panel>
  );
}

function MatchCard({ match, listing }: { match: MatchOut; listing: ListingOut | undefined }) {
  const categoryLabel = useCategoryLabel();
  const price = listing?.price_per_kg_dzd ?? null;

  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-golden">
            {categoryLabel(match.category)}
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
        <span className="flex items-center gap-1">
          <Tag className="size-3.5 text-secondary" />
          {price == null ? "—" : formatPricePerKg(price)}
        </span>
        <span className="flex items-center gap-1">
          <Truck className="size-3.5 text-secondary" />
          {formatDZD(match.est_transport_dzd)}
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
          {...(price == null ? {} : { askingPricePerKg: price })}
          wilaya={match.wilaya}
          trigger={<Button className="min-h-11 w-full rounded-full">{t.matches.offer}</Button>}
        />
      </div>
    </article>
  );
}
