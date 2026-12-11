/**
 * Company overview: the four numbers that decide the day, then the work.
 *
 * Two blocks, because they are the two things a transformer does: the lots
 * running right now, and the next load of material to go and fetch. The
 * scored matches and the activity feed used to sit here too, repeating the
 * matches page and the offers page one screen away.
 *
 * `GET /matches` answers 409 when the criteria are missing, which is a real
 * state for a company registered in a hurry — the figure reads "—" rather
 * than 0, because "no criteria" is not "no matches".
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ClipboardList, Factory, Network, Package, Truck } from "lucide-react";

import { BatchBadge, CollectionBadge, Field } from "@/components/dash/Badges";
import { DashLayout, Panel, StatCard } from "@/components/dash/DashLayout";
import { EmptyState, ErrorState, LoadingStats } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import type { BatchOut, OfferOut } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { formatDate, formatKg, formatNumber } from "@/lib/format";
import { categoryPhoto } from "@/lib/images";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, ui } from "@/lib/texts";

/** Rows of the production table, and so the number of detail requests. */
const RUNNING_ROWS = 5;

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
  const running = activeBatches.slice(0, RUNNING_ROWS);
  const placed = (orders.data?.items ?? []).filter((order) => order.status === "placed");
  const stock = myProducts.reduce((sum, product) => sum + product.stock_kg, 0);

  // Bought, accepted, not collected yet — oldest acceptance first, because
  // that is the one that has been waiting longest.
  const toCollect = (offers.data?.items ?? [])
    .filter((offer) => offer.status === "accepted" && offer.collection_status !== "collected")
    .sort((a, b) => (a.accepted_at ?? "").localeCompare(b.accepted_at ?? ""));
  const nextCollection = toCollect[0];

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
            hint={t.home.newMatchesHint}
            icon={Network}
          />
          <StatCard
            label={t.home.activeBatches}
            value={String(activeBatches.length)}
            hint={t.home.activeBatchesHint}
            icon={Factory}
          />
          <StatCard
            label={t.home.stock}
            value={formatKg(stock)}
            hint={t.home.stockHint}
            icon={Package}
          />
          <StatCard
            label={t.home.ordersToHandle}
            value={String(placed.length)}
            hint={t.home.ordersHint}
            icon={ClipboardList}
          />
        </div>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <RunningProduction batches={running} pending={batches.isPending} />
        <NextCollection offer={nextCollection} pending={offers.isPending} />
      </div>
    </DashLayout>
  );
}

function RunningProduction({ batches, pending }: { batches: BatchOut[]; pending: boolean }) {
  const categoryLabel = useCategoryLabel();
  // The list endpoint carries no inputs, so the materials of each row come
  // from its own detail request — at most RUNNING_ROWS of them, and only for
  // the rows actually on screen.
  const details = useQueries({
    queries: batches.map((batch) => ({
      queryKey: keys.batch(batch.id),
      queryFn: () => api.getBatch(batch.id),
    })),
  });

  return (
    <Panel
      title={t.home.runningTitle}
      description={t.home.runningSubtitle}
      action={
        <Button variant="ghost" size="sm" asChild>
          <Link to="/dashboard/company/production">{t.home.runningManage} →</Link>
        </Button>
      }
    >
      {batches.length === 0 && !pending ? (
        <EmptyState
          icon={Factory}
          title={t.home.runningEmpty.title}
          text={t.home.runningEmpty.text}
          action={{ label: t.home.runningCreate, to: "/dashboard/company/production" }}
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.home.colBatch}</TableHead>
                <TableHead>{t.home.colInputs}</TableHead>
                <TableHead>{t.home.colStart}</TableHead>
                <TableHead className="text-right">{t.home.colQuantity}</TableHead>
                <TableHead className="whitespace-nowrap text-right">{t.home.colTarget}</TableHead>
                <TableHead>{t.home.colStatus}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.map((batch, index) => {
                const inputs = details[index]?.data?.inputs ?? [];
                const targets = batch.targets;
                const cnMin = targets?.["cn_min"];
                const cnMax = targets?.["cn_max"];
                return (
                  <TableRow key={batch.id}>
                    <TableCell className="font-mono text-xs font-semibold whitespace-nowrap">
                      <Link
                        to="/dashboard/company/batches/$batchId"
                        params={{ batchId: String(batch.id) }}
                        className="hover:underline"
                      >
                        {batch.batch_code}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-32 truncate text-muted-foreground">
                      {inputs.length === 0
                        ? "—"
                        : inputs.map((input) => categoryLabel(input.category_code)).join(", ")}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(batch.created_at)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatKg(batch.total_quantity_kg)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {typeof cnMin === "number" && typeof cnMax === "number"
                        ? `${formatNumber(batch.cn)} / ${formatNumber(cnMin)}–${formatNumber(cnMax)}`
                        : formatNumber(batch.cn)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <BatchBadge status={batch.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </Panel>
  );
}

function NextCollection({ offer, pending }: { offer: OfferOut | undefined; pending: boolean }) {
  const categoryLabel = useCategoryLabel();
  if (!offer) {
    return (
      <Panel title={t.home.nextCollectionTitle}>
        {!pending && (
          <EmptyState
            icon={Truck}
            title={t.home.nextCollectionEmpty.title}
            text={t.home.nextCollectionEmpty.text}
            action={{ label: t.home.nextCollectionCta, to: "/dashboard/company/offers" }}
          />
        )}
      </Panel>
    );
  }

  const category = offer.listing?.category ?? null;

  return (
    <Panel title={t.home.nextCollectionTitle}>
      <div className="overflow-hidden rounded-2xl">
        <img
          src={categoryPhoto(category)}
          alt=""
          loading="lazy"
          className="aspect-[16/9] w-full object-cover"
        />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4">
        <Field label={fields.category}>{categoryLabel(category)}</Field>
        <Field label={fields.quantity}>{formatKg(offer.quantity_kg)}</Field>
        <Field label={fields.wilaya}>{offer.listing?.wilaya ?? "—"}</Field>
        <Field label={t.home.nextCollectionAccepted}>
          {offer.accepted_at ? formatDate(offer.accepted_at) : "—"}
        </Field>
      </dl>

      <div className="mt-4 flex items-center justify-between gap-3">
        <CollectionBadge status={offer.collection_status} />
        <Button variant="outline" className="min-h-11 rounded-full" asChild>
          <Link to="/dashboard/company/offers">{t.home.nextCollectionCta}</Link>
        </Button>
      </div>
    </Panel>
  );
}
