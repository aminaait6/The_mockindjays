/**
 * All open listings (RF-E2): category, wilaya, quantity and radius filters.
 *
 * Unlike /matches this ignores the company's criteria, so it also shows what
 * falls just outside them — useful when the radius is a little too tight.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ScanSearch } from "lucide-react";
import { useState } from "react";

import { Field, IndicativeBadge, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { OfferDialog } from "@/components/dash/OfferDialog";
import { Pager } from "@/components/dash/Pager";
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
import { api, imageUrl, PAGE_SIZE } from "@/lib/api";
import type { ListingOut, ListingSearchParams } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { categoryImage } from "@/lib/images";
import { keys, useCategories, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, disposalLabels, fields, notices, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/marketplace")({
  head: () => pageHead(t.marketplace.title, t.marketplace.subtitle),
  component: Marketplace,
});

function Marketplace() {
  const { user } = useAuth();
  const categories = useCategories();
  const wilayas = useWilayas();

  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("all");
  const [wilaya, setWilaya] = useState("all");
  const [minQty, setMinQty] = useState("");
  const [radius, setRadius] = useState("");

  const hasPosition = user?.lat != null && user?.lng != null;

  const params: ListingSearchParams = {
    page,
    page_size: PAGE_SIZE,
    status: "open",
    ...(category === "all" ? {} : { category }),
    ...(wilaya === "all" ? {} : { wilaya }),
    ...(minQty ? { min_qty: Number(minQty) } : {}),
    ...(radius && hasPosition
      ? { near: `${user?.lat},${user?.lng}`, radius_km: Number(radius) }
      : {}),
  };

  const query = useQuery({
    queryKey: keys.listingSearch(params),
    queryFn: () => api.searchListings(params),
  });

  function reset() {
    setCategory("all");
    setWilaya("all");
    setMinQty("");
    setRadius("");
    setPage(1);
  }

  return (
    <DashLayout title={t.marketplace.title} subtitle={t.marketplace.subtitle}>
      <Panel
        title={ui.filters}
        action={
          <Button variant="ghost" size="sm" className="rounded-full" onClick={reset}>
            {ui.reset}
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="category">{t.marketplace.category}</Label>
            <Select
              value={category}
              onValueChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
            >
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
            <Select
              value={wilaya}
              onValueChange={(value) => {
                setWilaya(value);
                setPage(1);
              }}
            >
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

          <div className="space-y-2">
            <Label htmlFor="min_qty">{t.marketplace.minQty}</Label>
            <Input
              id="min_qty"
              type="number"
              min={0}
              step={100}
              value={minQty}
              onChange={(event) => {
                setMinQty(event.target.value);
                setPage(1);
              }}
              className="h-11 rounded-full px-5"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="radius">{t.marketplace.radius}</Label>
            <Input
              id="radius"
              type="number"
              min={1}
              step={10}
              disabled={!hasPosition}
              value={radius}
              onChange={(event) => {
                setRadius(event.target.value);
                setPage(1);
              }}
              className="h-11 rounded-full px-5"
            />
            {!hasPosition && (
              <p className="px-1 text-xs text-muted-foreground">{t.marketplace.radiusHint}</p>
            )}
          </div>
        </div>
      </Panel>

      <div className="mt-6">
        <QueryState
          isPending={query.isPending}
          error={query.error}
          refetch={() => void query.refetch()}
          loading={<LoadingCards count={6} />}
          isEmpty={(query.data?.items.length ?? 0) === 0}
          empty={
            <EmptyState
              icon={ScanSearch}
              title={t.marketplace.empty.title}
              text={t.marketplace.empty.text}
              action={{ label: ui.reset, onClick: reset }}
            />
          }
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {(query.data?.items ?? []).map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </QueryState>

        {query.data && (
          <Pager
            page={query.data.page}
            pageSize={query.data.page_size}
            total={query.data.total}
            onChange={setPage}
            pending={query.isFetching}
          />
        )}
      </div>
    </DashLayout>
  );
}

function ListingCard({ listing }: { listing: ListingOut }) {
  const photo = imageUrl(listing);

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition-transform hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-cream">
        <img
          src={photo ?? categoryImage(listing.category)}
          alt=""
          loading="lazy"
          className="size-full object-cover"
          onError={(event) => {
            event.currentTarget.src = categoryImage(listing.category);
          }}
        />
        <span className="absolute left-3 top-3">
          <Pill tone="neutral" className="bg-card/90 text-golden">
            {listing.category ?? "—"}
          </Pill>
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <dl className="grid grid-cols-2 gap-3">
          <Field label={fields.quantity}>{formatKg(listing.quantity_kg)}</Field>
          <Field label={fields.price}>{formatPricePerKg(listing.price_per_kg_dzd)}</Field>
          <Field label={fields.wilaya}>{listing.wilaya ?? "—"}</Field>
          <Field label={fields.total}>{formatDZD(listing.total_dzd)}</Field>
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="neutral">{disposalLabels[listing.disposal_method]}</Pill>
          {listing.needs_verification && <IndicativeBadge label={notices.ai} />}
          {listing.contamination_visible && <Pill tone="danger">{t.production.contamination}</Pill>}
        </div>

        {listing.available_from && (
          <p className="text-xs text-muted-foreground">
            {fields.availableFrom} {formatDate(listing.available_from)}
          </p>
        )}
        {listing.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{listing.description}</p>
        )}

        <div className="mt-auto pt-2">
          <OfferDialog
            listingId={listing.id}
            category={listing.category}
            quantityKg={listing.quantity_kg}
            askingPricePerKg={listing.price_per_kg_dzd}
            wilaya={listing.wilaya}
            trigger={<Button className="min-h-11 w-full rounded-full">{t.matches.offer}</Button>}
          />
        </div>
      </div>
    </article>
  );
}
