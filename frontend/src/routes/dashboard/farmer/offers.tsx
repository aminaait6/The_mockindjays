/**
 * Offers received (RF-F4, RF-F5) and collection tracking (RF-F6).
 *
 * Accepting is irreversible and refuses the other pending offers (rule 13.2),
 * so it goes through a confirmation that says exactly that. The collection
 * tracker only ever moves forward (rule 13.3).
 */

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Handshake, Truck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { CollectionBadge, Field, OfferBadge, Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Pager } from "@/components/dash/Pager";
import { EmptyState, LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api, errorMessage, PAGE_SIZE } from "@/lib/api";
import type { CollectionStatus, OfferOut } from "@/lib/api-types";
import { formatDateTime, formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { collectionStatusLabels, fields, supplier as t } from "@/lib/texts";

const COLLECTION_FLOW: CollectionStatus[] = ["pending", "scheduled", "collected"];

export const Route = createFileRoute("/dashboard/farmer/offers")({
  head: () => pageHead(t.offers.title, t.offers.subtitle),
  component: SupplierOffers,
});

function SupplierOffers() {
  const categoryLabel = useCategoryLabel();
  const [page, setPage] = useState(1);
  const params = { page, page_size: PAGE_SIZE };
  const query = useQuery({
    queryKey: keys.myOffers(params),
    queryFn: () => api.myOffers(params),
  });

  const items = query.data?.items ?? [];
  const pending = items.filter((offer) => offer.status === "pending");
  const decided = items.filter((offer) => offer.status !== "pending");
  const collections = items.filter(
    (offer) => offer.status === "accepted" && offer.collection_status !== "collected",
  );

  return (
    <DashLayout title={t.offers.title} subtitle={t.offers.subtitle}>
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingRows rows={4} />}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            icon={Handshake}
            title={t.offers.empty.title}
            text={t.offers.empty.text}
            action={{ label: t.offers.empty.cta, to: "/dashboard/farmer/listings" }}
          />
        }
      >
        <div className="space-y-6">
          {pending.length > 0 && (
            <Panel title={t.offers.title} description={t.offers.subtitle}>
              <ul className="space-y-3">
                {pending.map((offer) => (
                  <li key={offer.id}>
                    <OfferRow offer={offer} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {collections.length > 0 && (
            <Panel title={t.offers.collectionTitle}>
              <ul className="space-y-5">
                {collections.map((offer) => (
                  <li key={offer.id}>
                    <CollectionTracker offer={offer} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {decided.length > 0 && (
            <Panel title={t.offers.collection}>
              <ul className="divide-y divide-border">
                {decided.map((offer) => (
                  <li
                    key={offer.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{offer.company_name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {categoryLabel(offer.listing?.category)} · {formatKg(offer.quantity_kg)} ·{" "}
                        {formatDZD(offer.total_dzd)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <OfferBadge status={offer.status} />
                      {offer.status === "accepted" && (
                        <CollectionBadge status={offer.collection_status} />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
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
    </DashLayout>
  );
}

function OfferRow({ offer }: { offer: OfferOut }) {
  const categoryLabel = useCategoryLabel();
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.offers });
    void queryClient.invalidateQueries({ queryKey: keys.listings });
  };

  const accept = useMutation({
    mutationFn: () => api.acceptOffer(offer.id),
    onSuccess: () => {
      toast.success(t.offers.accepted);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const reject = useMutation({
    mutationFn: () => api.rejectOffer(offer.id),
    onSuccess: () => {
      toast.success(t.offers.rejected);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="rounded-3xl border border-border bg-muted/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">{offer.company_name ?? "—"}</p>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(offer.created_at)} · {categoryLabel(offer.listing?.category)}
          </p>
        </div>
        <Pill tone="info">{formatDZD(offer.total_dzd)}</Pill>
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
        <Confirm
          title={t.offers.acceptTitle}
          text={t.offers.acceptText(formatDZD(offer.total_dzd), offer.company_name ?? "—")}
          confirmLabel={t.offers.accept}
          pending={accept.isPending}
          onConfirm={() => accept.mutate()}
        >
          <Button className="min-h-11 rounded-full">
            <Check className="size-4" /> {t.offers.accept}
          </Button>
        </Confirm>
        <Confirm
          title={t.offers.rejectTitle}
          text={t.offers.rejectText}
          confirmLabel={t.offers.reject}
          destructive
          pending={reject.isPending}
          onConfirm={() => reject.mutate()}
        >
          <Button variant="outline" className="min-h-11 rounded-full">
            <X className="size-4" /> {t.offers.reject}
          </Button>
        </Confirm>
      </div>
    </div>
  );
}

function CollectionTracker({ offer }: { offer: OfferOut }) {
  const categoryLabel = useCategoryLabel();
  const queryClient = useQueryClient();
  const current = COLLECTION_FLOW.indexOf(offer.collection_status);

  const advance = useMutation({
    mutationFn: (next: CollectionStatus) => api.setCollection(offer.id, next),
    onSuccess: () => {
      toast.success(t.offers.collectionUpdated);
      void queryClient.invalidateQueries({ queryKey: keys.offers });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">
          {categoryLabel(offer.listing?.category)} · {formatKg(offer.quantity_kg)}
        </p>
        <p className="text-xs text-muted-foreground">{offer.company_name ?? "—"}</p>
      </div>

      <ol className="mt-3 grid grid-cols-3 gap-1.5">
        {COLLECTION_FLOW.map((state, index) => (
          <li key={state}>
            <div
              className={`h-1.5 rounded-full ${index <= current ? "bg-secondary" : "bg-muted"}`}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              {collectionStatusLabels[state]}
            </p>
          </li>
        ))}
      </ol>

      {offer.collection_status === "scheduled" && (
        <Confirm
          title={t.offers.markCollectedTitle}
          text={t.offers.markCollectedText}
          confirmLabel={t.offers.markCollected}
          pending={advance.isPending}
          onConfirm={() => advance.mutate("collected")}
        >
          <Button size="sm" variant="outline" className="mt-3 min-h-11 rounded-full">
            <Truck className="size-4" /> {t.offers.markCollected}
          </Button>
        </Confirm>
      )}
    </div>
  );
}
