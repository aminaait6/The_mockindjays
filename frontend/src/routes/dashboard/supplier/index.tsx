/**
 * Supplier overview: the numbers first, then what to do next, then activity.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coins, Handshake, Package, PlusCircle, Truck } from "lucide-react";

import { CollectionBadge, ListingBadge, OfferBadge } from "@/components/dash/Badges";
import { DashLayout, NextStep, Panel, StatCard } from "@/components/dash/DashLayout";
import { EmptyState, ErrorState, LoadingStats } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { supplier as t, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/supplier/")({
  head: () => pageHead(t.home.subtitle, t.home.subtitle),
  component: SupplierHome,
});

function SupplierHome() {
  const { user } = useAuth();
  const listings = useQuery({
    queryKey: keys.myListings({ page_size: 50 }),
    queryFn: () => api.myListings({ page_size: 50 }),
  });
  const offers = useQuery({
    queryKey: keys.myOffers({ page_size: 50 }),
    queryFn: () => api.myOffers({ page_size: 50 }),
  });

  const items = listings.data?.items ?? [];
  const offerItems = offers.data?.items ?? [];
  const open = items.filter((listing) => listing.status === "open");
  const pending = offerItems.filter((offer) => offer.status === "pending");
  const accepted = offerItems.filter((offer) => offer.status === "accepted");
  const collecting = accepted.filter((offer) => offer.collection_status !== "collected");
  const acceptedTotal = accepted.reduce((sum, offer) => sum + offer.total_dzd, 0);

  const pendingQuery = listings.isPending || offers.isPending;
  const error = listings.error ?? offers.error;

  return (
    <DashLayout
      title={t.home.title(user?.full_name ?? "")}
      subtitle={t.home.subtitle}
      actions={
        <Button asChild className="rounded-full">
          <Link to="/dashboard/supplier/new">
            <PlusCircle className="size-4" /> {t.create.title}
          </Link>
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={() => void listings.refetch()} />}

      {pendingQuery ? (
        <LoadingStats />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t.home.openListings}
            value={String(open.length)}
            hint={formatKg(open.reduce((sum, listing) => sum + listing.quantity_kg, 0))}
            icon={Package}
          />
          <StatCard label={t.home.pendingOffers} value={String(pending.length)} icon={Handshake} />
          <StatCard
            label={t.home.earned}
            value={formatDZD(acceptedTotal)}
            hint={t.home.earnedHint}
            icon={Coins}
          />
          <StatCard label={t.home.collections} value={String(collecting.length)} icon={Truck} />
        </div>
      )}

      {/* What to do next */}
      <h2 className="mt-8 mb-4 font-display text-lg font-semibold">{ui.whatToDo}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.length === 0 ? (
          <NextStep {...t.home.nextSteps.publish} to="/dashboard/supplier/new" icon={PlusCircle} />
        ) : null}
        {pending.length > 0 ? (
          <NextStep
            title={t.home.nextSteps.answer.title(pending.length)}
            text={t.home.nextSteps.answer.text}
            cta={t.home.nextSteps.answer.cta}
            to="/dashboard/supplier/offers"
            icon={Handshake}
          />
        ) : null}
        {collecting.length > 0 ? (
          <NextStep {...t.home.nextSteps.collection} to="/dashboard/supplier/offers" icon={Truck} />
        ) : null}
        {items.length > 0 && pending.length === 0 && collecting.length === 0 ? (
          <NextStep {...t.home.nextSteps.allGood} to="/dashboard/supplier/new" icon={PlusCircle} />
        ) : null}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Panel
          title={t.listings.title}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/supplier/listings">{ui.all} →</Link>
            </Button>
          }
        >
          {items.length === 0 ? (
            <EmptyState
              icon={Package}
              title={t.listings.empty.title}
              text={t.listings.empty.text}
              action={{ label: t.listings.empty.cta, to: "/dashboard/supplier/new" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.slice(0, 5).map((listing) => (
                <li key={listing.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{listing.category ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatKg(listing.quantity_kg)} · {formatPricePerKg(listing.price_per_kg_dzd)}
                    </p>
                  </div>
                  <ListingBadge status={listing.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={ui.recentActivity}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/supplier/offers">{ui.all} →</Link>
            </Button>
          }
        >
          {offerItems.length === 0 ? (
            <EmptyState
              icon={Handshake}
              title={t.offers.empty.title}
              text={t.offers.empty.text}
              action={{ label: t.offers.empty.cta, to: "/dashboard/supplier/listings" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {offerItems.slice(0, 5).map((offer) => (
                <li key={offer.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{offer.company_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {offer.listing?.category ?? "—"} · {formatDZD(offer.total_dzd)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <OfferBadge status={offer.status} />
                    {offer.status === "accepted" && (
                      <CollectionBadge status={offer.collection_status} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </DashLayout>
  );
}
