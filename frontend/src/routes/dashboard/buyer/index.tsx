/**
 * Buyer overview: my soil, the best current recommendation, my orders.
 *
 * The soil profile answers 404 when nothing was entered, which is a normal
 * state, not an error — the page turns it into the first thing to do.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Sparkles, Sprout, Wallet } from "lucide-react";

import { Field, LabBadge, OrderBadge, Pill } from "@/components/dash/Badges";
import { DashLayout, NextStep, Panel, StatCard } from "@/components/dash/DashLayout";
import { EmptyState, ErrorState, LoadingStats } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDZD, formatKg, formatNumber, formatPct } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { buyer as t, fields, textureLabels, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/buyer/")({
  head: () => pageHead(t.home.soilTitle, t.home.subtitle),
  component: BuyerHome,
});

function BuyerHome() {
  const { user } = useAuth();

  const soil = useQuery({ queryKey: keys.soil(), queryFn: () => api.soil(), retry: false });
  const orders = useQuery({
    queryKey: keys.myOrders({ page_size: 50 }),
    queryFn: () => api.myOrders({ page_size: 50 }),
  });
  const products = useQuery({
    queryKey: keys.products({ page_size: 6 }),
    queryFn: () => api.products({ page_size: 6 }),
  });

  // 404 here only means "no profile saved yet" (SRS 10.7).
  const soilMissing = soil.error instanceof ApiError && soil.error.status === 404;
  const soilError = soil.error && !soilMissing ? soil.error : null;

  const items = orders.data?.items ?? [];
  const open = items.filter((order) => order.status === "placed" || order.status === "confirmed");
  const spent = items
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.total_dzd, 0);
  const verified = (products.data?.items ?? []).filter((product) => product.lab_verified);
  const topPick = verified[0] ?? products.data?.items[0];

  return (
    <DashLayout
      title={user?.full_name ?? ""}
      subtitle={t.home.subtitle}
      actions={
        <Button asChild className="rounded-full">
          <Link to="/dashboard/buyer/advisor">
            <Sparkles className="size-4" /> {t.advisor.title}
          </Link>
        </Button>
      }
    >
      {soilError && <ErrorState error={soilError} onRetry={() => void soil.refetch()} />}

      {orders.isPending || soil.isPending ? (
        <LoadingStats />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t.soil.ph}
            value={soilMissing ? "—" : formatNumber(soil.data?.ph ?? null, 1)}
            hint={soilMissing ? t.home.soilEmpty : (soil.data?.wilaya ?? "")}
            icon={Sprout}
          />
          <StatCard
            label={t.soil.om}
            value={soilMissing ? "—" : formatPct(soil.data?.organic_matter_pct ?? null, 1)}
            icon={Sprout}
          />
          <StatCard label={t.orders.title} value={String(open.length)} icon={ClipboardList} />
          <StatCard label={t.home.spent} value={formatDZD(spent)} icon={Wallet} />
        </div>
      )}

      <h2 className="mb-4 mt-8 font-display text-lg font-semibold">{ui.whatToDo}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {soilMissing && (
          <NextStep {...t.home.nextSteps.soil} to="/dashboard/buyer/soil" icon={Sprout} />
        )}
        <NextStep {...t.home.nextSteps.advise} to="/dashboard/buyer/advisor" icon={Sparkles} />
        {items.length === 0 && (
          <NextStep
            {...t.home.nextSteps.order}
            to="/dashboard/buyer/catalog"
            icon={ClipboardList}
          />
        )}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Panel
          title={t.home.soilTitle}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/buyer/soil">{ui.edit} →</Link>
            </Button>
          }
        >
          {soilMissing ? (
            <EmptyState
              icon={Sprout}
              title={t.home.soilEmpty}
              text={t.home.nextSteps.soil.text}
              action={{ label: t.home.nextSteps.soil.cta, to: "/dashboard/buyer/soil" }}
            />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field label={t.soil.wilaya}>{soil.data?.wilaya ?? "—"}</Field>
                <Field label={t.soil.ph}>{formatNumber(soil.data?.ph ?? null, 1)}</Field>
                <Field label={t.soil.ec}>{formatNumber(soil.data?.ec_ds_m ?? null, 1)}</Field>
                <Field label={t.soil.om}>
                  {formatPct(soil.data?.organic_matter_pct ?? null, 1)}
                </Field>
                <Field label={t.soil.texture}>
                  {soil.data?.texture
                    ? (textureLabels[soil.data.texture] ?? soil.data.texture)
                    : "—"}
                </Field>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Pill tone={soil.data?.from_lab_test ? "positive" : "warning"}>
                  {soil.data?.from_lab_test ? t.soil.fromLab : t.soil.fromLabHint}
                </Pill>
                {soil.data && (
                  <span className="text-xs text-muted-foreground">
                    {t.soil.lastUpdate(formatDate(soil.data.updated_at))}
                  </span>
                )}
              </div>
            </>
          )}
        </Panel>

        <Panel
          title={t.home.orders}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/dashboard/buyer/orders">{ui.all} →</Link>
            </Button>
          }
        >
          {items.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={t.orders.empty.title}
              text={t.orders.empty.text}
              action={{ label: t.orders.empty.cta, to: "/dashboard/buyer/advisor" }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.slice(0, 5).map((order) => (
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
      </div>

      {topPick && (
        <div className="mt-6">
          <Panel title={t.home.topPick} description={t.catalog.subtitle}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold">{topPick.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatKg(topPick.stock_kg)} · {formatDZD(topPick.price_per_kg_dzd)} /{" "}
                  {fields.unitPrice.toLowerCase()}
                </p>
                <div className="mt-2">
                  <LabBadge verified={topPick.lab_verified} />
                </div>
              </div>
              <Button className="min-h-11 rounded-full" asChild>
                <Link
                  to="/dashboard/buyer/products/$productId"
                  params={{ productId: String(topPick.id) }}
                >
                  {t.advisor.details}
                </Link>
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </DashLayout>
  );
}
