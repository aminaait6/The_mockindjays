/**
 * Farmer overview: both sides of the loop on one screen.
 *
 * A farm sells its residue and buys fertilizer, so the page carries two rows
 * of figures under their own headings rather than one undifferentiated row of
 * eight — a farmer looking at it should see at a glance which half needs them.
 * "What to do next" mixes the two: the next useful action is the next useful
 * action, whichever side it belongs to.
 *
 * The soil profile answers 404 when nothing was entered, which is a normal
 * state, not an error — the page turns it into the first thing to do.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  Coins,
  Handshake,
  Package,
  PlusCircle,
  Sparkles,
  Sprout,
  Truck,
  Wallet,
} from "lucide-react";

import {
  CollectionBadge,
  Field,
  ListingBadge,
  OfferBadge,
  OrderBadge,
} from "@/components/dash/Badges";
import { DashLayout, NextStep, Panel, StatCard } from "@/components/dash/DashLayout";
import { EmptyState, ErrorState, LoadingStats } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDZD, formatKg, formatNumber, formatPct, formatPricePerKg } from "@/lib/format";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { buyer as b, dash, supplier as t, textureLabels, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/farmer/")({
  head: () => pageHead(t.home.subtitle, t.home.subtitle),
  component: FarmerHome,
});

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 mb-4 font-display text-lg font-semibold first:mt-0">{children}</h2>;
}

function FarmerHome() {
  const categoryLabel = useCategoryLabel();
  const { user } = useAuth();

  // Selling side.
  const listings = useQuery({
    queryKey: keys.myListings({ page_size: 50 }),
    queryFn: () => api.myListings({ page_size: 50 }),
  });
  const offers = useQuery({
    queryKey: keys.myOffers({ page_size: 50 }),
    queryFn: () => api.myOffers({ page_size: 50 }),
  });
  // Buying side.
  const soil = useQuery({ queryKey: keys.soil(), queryFn: () => api.soil(), retry: false });
  const orders = useQuery({
    queryKey: keys.myOrders({ page_size: 50 }),
    queryFn: () => api.myOrders({ page_size: 50 }),
  });

  const items = listings.data?.items ?? [];
  const offerItems = offers.data?.items ?? [];
  const open = items.filter((listing) => listing.status === "open");
  const pending = offerItems.filter((offer) => offer.status === "pending");
  const accepted = offerItems.filter((offer) => offer.status === "accepted");
  const collecting = accepted.filter((offer) => offer.collection_status !== "collected");
  const acceptedTotal = accepted.reduce((sum, offer) => sum + offer.total_dzd, 0);

  // 404 here only means "no profile saved yet" (SRS 10.7).
  const soilMissing = soil.error instanceof ApiError && soil.error.status === 404;
  const soilError = soil.error && !soilMissing ? soil.error : null;

  const orderItems = orders.data?.items ?? [];
  const openOrders = orderItems.filter(
    (order) => order.status === "placed" || order.status === "confirmed",
  );
  const spent = orderItems
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.total_dzd, 0);

  const sellPending = listings.isPending || offers.isPending;
  const buyPending = orders.isPending || soil.isPending;
  const error = listings.error ?? offers.error ?? orders.error ?? soilError;

  return (
    <DashLayout
      title={t.home.title(user?.full_name ?? "")}
      subtitle={t.home.subtitle}
      actions={
        <Button asChild className="rounded-full">
          <Link to="/dashboard/farmer/new">
            <PlusCircle className="size-4" /> {t.create.title}
          </Link>
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={() => void listings.refetch()} />}

      <SectionTitle>{dash.groups.sell}</SectionTitle>
      {sellPending ? (
        <LoadingStats />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t.home.openListings}
            value={String(open.length)}
            hint={`${formatKg(open.reduce((sum, listing) => sum + listing.quantity_kg, 0))} · ${t.home.openListingsHint}`}
            icon={Package}
          />
          <StatCard
            label={t.home.pendingOffers}
            value={String(pending.length)}
            hint={t.home.pendingOffersHint}
            icon={Handshake}
          />
          <StatCard
            label={t.home.earned}
            value={formatDZD(acceptedTotal)}
            hint={t.home.earnedHint}
            icon={Coins}
          />
          <StatCard
            label={t.home.collections}
            value={String(collecting.length)}
            hint={t.home.collectionsHint}
            icon={Truck}
          />
        </div>
      )}

      <SectionTitle>{dash.groups.buy}</SectionTitle>
      {buyPending ? (
        <LoadingStats />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={b.soil.ph}
            value={soilMissing ? "—" : formatNumber(soil.data?.ph ?? null, 1)}
            hint={soilMissing ? b.home.soilEmpty : b.home.phHint}
            icon={Sprout}
          />
          <StatCard
            label={b.soil.om}
            value={soilMissing ? "—" : formatPct(soil.data?.organic_matter_pct ?? null, 1)}
            hint={b.home.omHint}
            icon={Sprout}
          />
          <StatCard
            label={b.orders.title}
            value={String(openOrders.length)}
            hint={b.home.ordersHint}
            icon={ClipboardList}
          />
          <StatCard
            label={b.home.spent}
            value={formatDZD(spent)}
            hint={b.home.spentHint}
            icon={Wallet}
          />
        </div>
      )}

      {/* What to do next, both sides mixed. */}
      <SectionTitle>{ui.whatToDo}</SectionTitle>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pending.length > 0 ? (
          <NextStep
            title={t.home.nextSteps.answer.title(pending.length)}
            text={t.home.nextSteps.answer.text}
            cta={t.home.nextSteps.answer.cta}
            to="/dashboard/farmer/offers"
            icon={Handshake}
          />
        ) : null}
        {collecting.length > 0 ? (
          <NextStep {...t.home.nextSteps.collection} to="/dashboard/farmer/offers" icon={Truck} />
        ) : null}
        {soilMissing ? (
          <NextStep {...b.home.nextSteps.soil} to="/dashboard/farmer/soil" icon={Sprout} />
        ) : null}
        <NextStep {...b.home.nextSteps.advise} to="/dashboard/farmer/advisor" icon={Sparkles} />
        {orderItems.length === 0 ? (
          <NextStep
            {...b.home.nextSteps.order}
            to="/dashboard/farmer/catalog"
            icon={ClipboardList}
          />
        ) : null}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Panel
          title={t.listings.title}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/farmer/listings">{ui.all} →</Link>
            </Button>
          }
        >
          {items.length === 0 ? (
            <EmptyState
              icon={Package}
              title={t.listings.empty.title}
              text={t.listings.empty.text}
              action={{ label: t.listings.empty.cta, to: "/dashboard/farmer/new" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.slice(0, 5).map((listing) => (
                <li key={listing.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{categoryLabel(listing.category)}</p>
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
              <Link to="/dashboard/farmer/offers">{ui.all} →</Link>
            </Button>
          }
        >
          {offerItems.length === 0 ? (
            <EmptyState
              icon={Handshake}
              title={t.offers.empty.title}
              text={t.offers.empty.text}
              action={{ label: t.offers.empty.cta, to: "/dashboard/farmer/listings" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {offerItems.slice(0, 5).map((offer) => (
                <li key={offer.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{offer.company_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {categoryLabel(offer.listing?.category)} · {formatDZD(offer.total_dzd)}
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

        <Panel
          title={b.home.orders}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/farmer/orders">{ui.all} →</Link>
            </Button>
          }
        >
          {orderItems.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={b.orders.empty.title}
              text={b.orders.empty.text}
              action={{ label: b.orders.empty.cta, to: "/dashboard/farmer/advisor" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {orderItems.slice(0, 5).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{order.product_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatKg(order.quantity_kg)} · {formatDZD(order.total_dzd)}
                    </p>
                  </div>
                  <OrderBadge status={order.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={b.home.soilTitle}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/farmer/soil">{ui.edit} →</Link>
            </Button>
          }
        >
          {soilMissing ? (
            <EmptyState
              icon={Sprout}
              title={b.home.soilEmpty}
              text={b.home.nextSteps.soil.text}
              action={{ label: b.home.nextSteps.soil.cta, to: "/dashboard/farmer/soil" }}
            />
          ) : (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label={b.soil.wilaya}>{soil.data?.wilaya ?? "—"}</Field>
              <Field label={b.soil.ph}>{formatNumber(soil.data?.ph ?? null, 1)}</Field>
              <Field label={b.soil.ec}>{formatNumber(soil.data?.ec_ds_m ?? null, 1)}</Field>
              <Field label={b.soil.om}>{formatPct(soil.data?.organic_matter_pct ?? null, 1)}</Field>
              <Field label={b.soil.texture}>
                {soil.data?.texture ? (textureLabels[soil.data.texture] ?? soil.data.texture) : "—"}
              </Field>
            </dl>
          )}
        </Panel>
      </div>
    </DashLayout>
  );
}
