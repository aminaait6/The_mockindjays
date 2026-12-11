/**
 * Company overview: the four numbers that decide the day, then the next step.
 *
 * `GET /matches` answers 409 when the criteria are missing, which is a real
 * state for a company registered in a hurry — the page turns it into the first
 * thing to fix instead of an error toast.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  Factory,
  Handshake,
  Network,
  Package,
  Settings2,
  Truck,
} from "lucide-react";

import { CollectionBadge, OfferBadge, OrderBadge, ScoreRing } from "@/components/dash/Badges";
import { DashLayout, NextStep, Panel, StatCard } from "@/components/dash/DashLayout";
import { EmptyState, ErrorState, LoadingStats } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDZD, formatKg, formatKm } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/")({
  head: () => pageHead(t.matches.title, t.matches.subtitle),
  component: CompanyHome,
});

function CompanyHome() {
  const { user } = useAuth();

  const matchesParams = { limit: 5 };
  const matches = useQuery({
    queryKey: keys.matches(matchesParams),
    queryFn: () => api.matches(matchesParams),
    retry: false,
  });
  const batches = useQuery({
    queryKey: keys.batches({ page_size: 50 }),
    queryFn: () => api.batches({ page_size: 50 }),
  });
  const offers = useQuery({
    queryKey: keys.myOffers({ page_size: 50 }),
    queryFn: () => api.myOffers({ page_size: 50 }),
  });
  const orders = useQuery({
    queryKey: keys.myOrders({ page_size: 50 }),
    queryFn: () => api.myOrders({ page_size: 50 }),
  });
  const products = useQuery({
    queryKey: keys.products({ page_size: 100 }),
    queryFn: () => api.products({ page_size: 100 }),
  });

  // The criteria are missing when the matcher refuses with 409 (SRS 10.4).
  const criteriaMissing = matches.error instanceof ApiError && matches.error.status === 409;

  const myBatchIds = new Set((batches.data?.items ?? []).map((batch) => batch.id));
  const myProducts = (products.data?.items ?? []).filter((product) =>
    myBatchIds.has(product.batch_id),
  );
  const activeBatches = (batches.data?.items ?? []).filter((batch) => batch.status !== "completed");
  const completedBatches = (batches.data?.items ?? []).filter(
    (batch) => batch.status === "completed",
  );
  const toCollect = (offers.data?.items ?? []).filter(
    (offer) => offer.status === "accepted" && offer.collection_status !== "collected",
  );
  const collected = (offers.data?.items ?? []).filter(
    (offer) => offer.status === "accepted" && offer.collection_status === "collected",
  );
  const placed = (orders.data?.items ?? []).filter((order) => order.status === "placed");
  const stock = myProducts.reduce((sum, product) => sum + product.stock_kg, 0);

  const loading = batches.isPending || offers.isPending || orders.isPending;
  const error = batches.error ?? offers.error ?? orders.error;

  return (
    <DashLayout
      title={user?.company?.name ?? user?.full_name ?? ""}
      subtitle={t.home.subtitle(user?.wilaya ?? ui.unknown)}
      actions={
        <Button asChild className="rounded-full">
          <Link to="/dashboard/company/matches">
            <Network className="size-4" /> {t.matches.title}
          </Link>
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={() => void batches.refetch()} />}

      {loading ? (
        <LoadingStats />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t.home.newMatches}
            value={criteriaMissing ? "—" : String(matches.data?.total ?? 0)}
            icon={Network}
          />
          <StatCard
            label={t.home.activeBatches}
            value={String(activeBatches.length)}
            hint={formatKg(activeBatches.reduce((sum, b) => sum + b.total_quantity_kg, 0))}
            icon={Factory}
          />
          <StatCard label={t.home.stock} value={formatKg(stock)} icon={Package} />
          <StatCard
            label={t.home.ordersToHandle}
            value={String(placed.length)}
            icon={ClipboardList}
          />
        </div>
      )}

      <h2 className="mb-4 mt-8 font-display text-lg font-semibold">{ui.whatToDo}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {criteriaMissing && (
          <NextStep {...t.home.nextSteps.criteria} to="/dashboard/account" icon={Settings2} />
        )}
        {!criteriaMissing && (matches.data?.total ?? 0) > 0 && (
          <NextStep
            title={t.home.nextSteps.match.title(matches.data?.total ?? 0)}
            text={t.home.nextSteps.match.text}
            cta={t.home.nextSteps.match.cta}
            to="/dashboard/company/matches"
            icon={Network}
          />
        )}
        {toCollect.length > 0 && (
          <NextStep {...t.home.nextSteps.collect} to="/dashboard/company/offers" icon={Truck} />
        )}
        {collected.length > 0 && activeBatches.length === 0 && (
          <NextStep {...t.home.nextSteps.batch} to="/dashboard/company/production" icon={Factory} />
        )}
        {completedBatches.length > myProducts.length && (
          <NextStep {...t.home.nextSteps.publish} to="/dashboard/company/products" icon={Package} />
        )}
        {placed.length > 0 && (
          <NextStep
            title={t.home.nextSteps.orders.title(placed.length)}
            text={t.home.nextSteps.orders.text}
            cta={t.home.nextSteps.orders.cta}
            to="/dashboard/company/orders"
            icon={ClipboardList}
          />
        )}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Panel
          title={t.matches.title}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/company/matches">{ui.all} →</Link>
            </Button>
          }
        >
          {criteriaMissing ? (
            <EmptyState
              icon={Settings2}
              title={t.matches.missingCriteria.title}
              text={t.matches.missingCriteria.text}
              action={{ label: t.matches.missingCriteria.cta, to: "/dashboard/account" }}
            />
          ) : (matches.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={Network}
              title={t.matches.empty.title}
              text={t.matches.empty.text}
              action={{ label: t.matches.empty.cta, to: "/dashboard/company/marketplace" }}
            />
          ) : (
            <ul className="space-y-3">
              {(matches.data?.items ?? []).map((match) => (
                <li
                  key={match.listing_id}
                  className="flex items-center gap-4 rounded-2xl bg-muted p-3"
                >
                  <ScoreRing score={match.score} className="size-12 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{match.category}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatKg(match.quantity_kg)} · {match.wilaya ?? "—"} ·{" "}
                      {formatKm(match.distance_km)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={ui.recentActivity}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/company/offers">{ui.all} →</Link>
            </Button>
          }
        >
          {(offers.data?.items.length ?? 0) === 0 && (orders.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={Handshake}
              title={t.offers.empty.title}
              text={t.offers.empty.text}
              action={{ label: t.offers.empty.cta, to: "/dashboard/company/matches" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {(offers.data?.items ?? []).slice(0, 4).map((offer) => (
                <li key={`o${offer.id}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{offer.listing?.category ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatKg(offer.quantity_kg)} · {formatDZD(offer.total_dzd)}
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
              {(orders.data?.items ?? []).slice(0, 3).map((order) => (
                <li key={`r${order.id}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{order.product_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {fields.quantity} {formatKg(order.quantity_kg)} · {formatDZD(order.total_dzd)}
                    </p>
                  </div>
                  <OrderBadge status={order.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </DashLayout>
  );
}
