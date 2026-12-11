/**
 * My offers (RF-E5) and the collection they lead to.
 *
 * The company drives the collection forward: pending -> scheduled ->
 * collected, never back (rule 13.3). Once collected, the material may enter a
 * batch, and the impact report becomes available (rule 13.11).
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Handshake, Leaf, Truck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { CollectionBadge, Field, OfferBadge, Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Pager } from "@/components/dash/Pager";
import { EmptyState, LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage, PAGE_SIZE } from "@/lib/api";
import type { CollectionStatus, OfferOut, OfferStatus } from "@/lib/api-types";
import { formatDateTime, formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { collectionStatusLabels, company as t, fields, offerStatusLabels, ui } from "@/lib/texts";

const STATUSES: OfferStatus[] = ["pending", "accepted", "rejected", "withdrawn"];

export const Route = createFileRoute("/dashboard/company/offers")({
  head: () => pageHead(t.offers.title, t.offers.subtitle),
  component: CompanyOffers,
});

function CompanyOffers() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OfferStatus | "all">("all");

  const params = { page, page_size: PAGE_SIZE, ...(status === "all" ? {} : { status }) };
  const query = useQuery({
    queryKey: keys.myOffers(params),
    queryFn: () => api.myOffers(params),
  });

  return (
    <DashLayout
      title={t.offers.title}
      subtitle={t.offers.subtitle}
      actions={
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as OfferStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-11 w-48 rounded-full" aria-label={ui.allStatuses}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{ui.allStatuses}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {offerStatusLabels[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingRows rows={4} />}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={
          <EmptyState
            icon={Handshake}
            title={t.offers.empty.title}
            text={t.offers.empty.text}
            action={{ label: t.offers.empty.cta, to: "/dashboard/company/matches" }}
          />
        }
      >
        <Panel title={t.offers.title}>
          <ul className="space-y-3">
            {(query.data?.items ?? []).map((offer) => (
              <li key={offer.id}>
                <OfferRow offer={offer} />
              </li>
            ))}
          </ul>
        </Panel>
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
    </DashLayout>
  );
}

function OfferRow({ offer }: { offer: OfferOut }) {
  const categoryLabel = useCategoryLabel();
  const queryClient = useQueryClient();

  const withdraw = useMutation({
    mutationFn: () => api.withdrawOffer(offer.id),
    onSuccess: () => {
      toast.success(t.offers.withdrawn);
      void queryClient.invalidateQueries({ queryKey: keys.offers });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const advance = useMutation({
    mutationFn: (next: CollectionStatus) => api.setCollection(offer.id, next),
    onSuccess: () => {
      toast.success(collectionStatusLabels.collected);
      void queryClient.invalidateQueries({ queryKey: keys.offers });
      void queryClient.invalidateQueries({ queryKey: ["impact"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="rounded-3xl border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">
            {categoryLabel(offer.listing?.category)}
          </p>
          <p className="text-xs text-muted-foreground">{formatDateTime(offer.created_at)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <OfferBadge status={offer.status} />
          {offer.status === "accepted" && <CollectionBadge status={offer.collection_status} />}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={fields.quantity}>{formatKg(offer.quantity_kg)}</Field>
        <Field label={fields.unitPrice}>{formatPricePerKg(offer.price_per_kg_dzd)}</Field>
        <Field label={fields.wilaya}>{offer.listing?.wilaya ?? "—"}</Field>
        <Field label={fields.total}>{formatDZD(offer.total_dzd)}</Field>
      </dl>

      {offer.message && (
        <p className="mt-3 rounded-2xl bg-card p-3 text-sm text-muted-foreground">
          {offer.message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {offer.status === "pending" && (
          <Confirm
            title={t.offers.withdrawTitle}
            text={t.offers.withdrawText}
            confirmLabel={t.offers.withdraw}
            destructive
            pending={withdraw.isPending}
            onConfirm={() => withdraw.mutate()}
          >
            <Button variant="outline" size="sm" className="min-h-11 rounded-full">
              <X className="size-4" /> {t.offers.withdraw}
            </Button>
          </Confirm>
        )}

        {offer.status === "accepted" && offer.collection_status === "pending" && (
          <Button
            size="sm"
            className="min-h-11 rounded-full"
            disabled={advance.isPending}
            onClick={() => advance.mutate("scheduled")}
          >
            <CalendarCheck className="size-4" /> {t.offers.schedule}
          </Button>
        )}

        {offer.status === "accepted" && offer.collection_status === "scheduled" && (
          <Confirm
            title={t.offers.collectedTitle}
            text={t.offers.collectedText}
            confirmLabel={t.offers.markCollected}
            pending={advance.isPending}
            onConfirm={() => advance.mutate("collected")}
          >
            <Button size="sm" className="min-h-11 rounded-full">
              <Truck className="size-4" /> {t.offers.markCollected}
            </Button>
          </Confirm>
        )}

        {offer.collection_status === "collected" && (
          <Pill tone="positive">{collectionStatusLabels.collected}</Pill>
        )}

        {offer.impact_available && (
          <Button variant="ghost" size="sm" className="min-h-11 rounded-full" asChild>
            <Link to="/dashboard/company/impact">
              <Leaf className="size-4" /> {t.offers.impact}
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
