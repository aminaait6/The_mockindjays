/**
 * Production and products (RF-E6 to RF-E9), in two tabs.
 *
 * A lot and the product published from it are one chain of work, so they are
 * one page: "Lots" simulates the mix and creates the batch, "Produits"
 * publishes a finished batch for sale. They used to be two sidebar entries,
 * which asked the company to remember which half it needed.
 *
 * The planner is a simulation on reference values, so every figure it returns
 * is labelled indicative and its assumptions are printed. A material marked
 * unknown or visibly contaminated blocks the calculation (rule 13.6), and the
 * blocked flag disables the create button rather than hiding the reason.
 *
 * A purchased material can only be a listing bought *and* collected by this
 * company (rule 13.4); anything else is entered by hand and the batch records
 * it as a manual entry.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Factory, FlaskConical, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BatchBadge, Field, IndicativeBadge, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { EmptyState, LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CompanyProducts } from "@/components/dash/CompanyProducts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import type { BatchInputIn, BatchPlanOut } from "@/lib/api-types";
import { formatDate, formatKg, formatNumber, formatPct } from "@/lib/format";
import { keys, useCategories } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, processTypeLabels, ui } from "@/lib/texts";

type Row = {
  key: string;
  /** Set when the material comes from a purchased listing (rule 13.4). */
  listingId: number | null;
  categoryId: number | null;
  label: string;
  quantityKg: string;
  moisturePct: string;
  contamination: boolean;
};

const PROCESS_TYPES = ["composting", "vermicomposting", "drying"];

export const Route = createFileRoute("/dashboard/company/production")({
  head: () => pageHead(t.production.title, t.production.subtitle),
  component: Production,
});

function Production() {
  const queryClient = useQueryClient();
  const categories = useCategories();

  const [processType, setProcessType] = useState("composting");
  const [rows, setRows] = useState<Row[]>([]);
  const [plan, setPlan] = useState<BatchPlanOut | null>(null);

  // Material available for a batch: bought, and already collected.
  const offers = useQuery({
    queryKey: keys.myOffers({ status: "accepted", page_size: 100 }),
    queryFn: () => api.myOffers({ status: "accepted", page_size: 100 }),
  });
  const batches = useQuery({
    queryKey: keys.batches({ page_size: 50 }),
    queryFn: () => api.batches({ page_size: 50 }),
  });

  const collected = (offers.data?.items ?? []).filter(
    (offer) => offer.collection_status === "collected",
  );
  const usedListingIds = new Set(
    rows.map((row) => row.listingId).filter((id): id is number => id != null),
  );
  const available = collected.filter((offer) => !usedListingIds.has(offer.listing_id));

  function categoryIdForCode(code: string | null): number | null {
    if (!code) return null;
    return categories.data?.find((item) => item.code === code)?.id ?? null;
  }

  function categoryLabel(id: number | null): string {
    return categories.data?.find((item) => item.id === id)?.name_fr ?? ui.unknown;
  }

  function addPurchased(offerId: string) {
    const offer = collected.find((item) => String(item.id) === offerId);
    if (!offer) return;
    const categoryId = categoryIdForCode(offer.listing?.category ?? null);
    setPlan(null);
    setRows((previous) => [
      ...previous,
      {
        key: `listing-${offer.listing_id}`,
        listingId: offer.listing_id,
        categoryId,
        label: categoryLabel(categoryId),
        quantityKg: String(offer.quantity_kg),
        moisturePct: "",
        contamination: false,
      },
    ]);
  }

  function addManual() {
    setPlan(null);
    setRows((previous) => [
      ...previous,
      {
        key: `manual-${Date.now()}`,
        listingId: null,
        categoryId: null,
        label: "",
        quantityKg: "",
        moisturePct: "",
        contamination: false,
      },
    ]);
  }

  function patchRow(key: string, patch: Partial<Row>) {
    setPlan(null);
    setRows((previous) => previous.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: string) {
    setPlan(null);
    setRows((previous) => previous.filter((row) => row.key !== key));
  }

  const validRows = rows.filter((row) => row.categoryId != null && Number(row.quantityKg) > 0);

  function planInputs() {
    return validRows.map((row) => ({
      category_id: row.categoryId as number,
      quantity_kg: Number(row.quantityKg),
      ...(row.moisturePct ? { moisture_pct: Number(row.moisturePct) } : {}),
      contamination_visible: row.contamination,
    }));
  }

  const simulate = useMutation({
    mutationFn: () => api.planBatch({ process_type: processType, inputs: planInputs() }),
    onSuccess: setPlan,
    onError: (error) => toast.error(errorMessage(error)),
  });

  const create = useMutation({
    mutationFn: () => {
      const inputs: BatchInputIn[] = validRows.map((row) => ({
        category_id: row.categoryId as number,
        quantity_kg: Number(row.quantityKg),
        ...(row.moisturePct ? { moisture_pct: Number(row.moisturePct) } : {}),
        contamination_visible: row.contamination,
        ...(row.listingId != null ? { listing_id: row.listingId } : {}),
      }));
      return api.createBatch({ process_type: processType, inputs });
    },
    onSuccess: (batch) => {
      toast.success(t.production.created(batch.batch_code));
      setRows([]);
      setPlan(null);
      void queryClient.invalidateQueries({ queryKey: ["batches"] });
      void queryClient.invalidateQueries({ queryKey: keys.offers });
      void queryClient.invalidateQueries({ queryKey: ["impact"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const totalKg = validRows.reduce((sum, row) => sum + Number(row.quantityKg), 0);

  return (
    <DashLayout title={t.production.title} subtitle={t.production.subtitle}>
      <Tabs defaultValue="batches">
        <TabsList className="mb-6">
          <TabsTrigger value="batches">{t.production.tabBatches}</TabsTrigger>
          <TabsTrigger value="products">{t.production.tabProducts}</TabsTrigger>
        </TabsList>

        <TabsContent value="batches">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <Panel
                title={t.production.plannerTitle}
                description={t.production.plannerSubtitle}
                action={<IndicativeBadge />}
              >
                <div className="space-y-2">
                  <Label htmlFor="process">{t.production.processType}</Label>
                  <Select
                    value={processType}
                    onValueChange={(value) => {
                      setProcessType(value);
                      setPlan(null);
                    }}
                  >
                    <SelectTrigger id="process" className="h-11 rounded-full px-5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROCESS_TYPES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {processTypeLabels[value] ?? value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="px-1 text-xs text-muted-foreground">{t.production.processHint}</p>
                </div>

                <h3 className="mt-6 font-display text-base font-semibold">
                  {t.production.inputs}
                  {totalKg > 0 && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      {formatKg(totalKg)}
                    </span>
                  )}
                </h3>

                {collected.length === 0 && (
                  <div className="mt-3">
                    <Notice tone="info">{t.production.noPurchased}</Notice>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Select value="" onValueChange={addPurchased}>
                    <SelectTrigger
                      className="h-11 w-64 rounded-full px-5"
                      disabled={available.length === 0}
                      aria-label={t.production.addPurchased}
                    >
                      <SelectValue placeholder={t.production.addPurchased} />
                    </SelectTrigger>
                    <SelectContent>
                      {available.map((offer) => (
                        <SelectItem key={offer.id} value={String(offer.id)}>
                          {categoryLabel(categoryIdForCode(offer.listing?.category ?? null))} ·{" "}
                          {formatKg(offer.quantity_kg)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-full"
                    onClick={addManual}
                  >
                    <Plus className="size-4" /> {t.production.addManual}
                  </Button>
                </div>

                {rows.length > 0 && (
                  <ul className="mt-5 space-y-3">
                    {rows.map((row) => (
                      <li
                        key={row.key}
                        className="rounded-2xl border border-border bg-muted/40 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <Pill tone={row.listingId != null ? "positive" : "neutral"}>
                            {row.listingId != null ? t.production.purchased : t.production.manual}
                          </Pill>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="rounded-full"
                            onClick={() => removeRow(row.key)}
                          >
                            <Trash2 className="size-4" />
                            <span className="sr-only">{t.production.remove}</span>
                          </Button>
                        </div>

                        <div className="mt-3 grid gap-3 sm:grid-cols-3">
                          <div className="space-y-1.5 sm:col-span-1">
                            <Label htmlFor={`cat-${row.key}`} className="text-xs">
                              {fields.category}
                            </Label>
                            {row.listingId != null ? (
                              <p className="pt-2 font-medium">{row.label}</p>
                            ) : (
                              <Select
                                value={row.categoryId != null ? String(row.categoryId) : ""}
                                onValueChange={(value) =>
                                  patchRow(row.key, {
                                    categoryId: Number(value),
                                    label: categoryLabel(Number(value)),
                                  })
                                }
                              >
                                <SelectTrigger
                                  id={`cat-${row.key}`}
                                  className="h-11 rounded-full px-4"
                                >
                                  <SelectValue placeholder={ui.allCategories} />
                                </SelectTrigger>
                                <SelectContent>
                                  {(categories.data ?? []).map((category) => (
                                    <SelectItem key={category.id} value={String(category.id)}>
                                      {category.name_fr}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor={`qty-${row.key}`} className="text-xs">
                              {t.production.quantity}
                            </Label>
                            <Input
                              id={`qty-${row.key}`}
                              type="number"
                              min={1}
                              value={row.quantityKg}
                              onChange={(event) =>
                                patchRow(row.key, { quantityKg: event.target.value })
                              }
                              className="h-11 rounded-full px-4"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor={`moist-${row.key}`} className="text-xs">
                              {t.production.moisture}
                            </Label>
                            <Input
                              id={`moist-${row.key}`}
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={row.moisturePct}
                              onChange={(event) =>
                                patchRow(row.key, { moisturePct: event.target.value })
                              }
                              className="h-11 rounded-full px-4"
                            />
                          </div>
                        </div>

                        <label
                          className="mt-3 flex min-h-11 items-center gap-3 text-sm"
                          htmlFor={`cont-${row.key}`}
                        >
                          <Checkbox
                            id={`cont-${row.key}`}
                            checked={row.contamination}
                            onCheckedChange={(checked) =>
                              patchRow(row.key, { contamination: checked === true })
                            }
                          />
                          {t.production.contamination}
                        </label>

                        {row.listingId == null && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t.production.manualHint}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="h-12 rounded-full"
                    disabled={validRows.length === 0 || simulate.isPending}
                    onClick={() => simulate.mutate()}
                  >
                    <FlaskConical className="size-4" /> {t.production.simulate}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 rounded-full"
                    disabled={validRows.length === 0 || create.isPending || plan?.blocked === true}
                    onClick={() => create.mutate()}
                  >
                    <Factory className="size-4" /> {t.production.create}
                  </Button>
                </div>
              </Panel>

              {plan && <PlanResult plan={plan} />}
            </div>

            <Panel
              title={t.production.batchesTitle}
              action={<Pill tone="info">{String(batches.data?.total ?? 0)}</Pill>}
            >
              <QueryState
                isPending={batches.isPending}
                error={batches.error}
                refetch={() => void batches.refetch()}
                loading={<LoadingRows rows={3} />}
                isEmpty={(batches.data?.items.length ?? 0) === 0}
                empty={
                  <EmptyState
                    icon={Factory}
                    title={t.production.batchesEmpty.title}
                    text={t.production.batchesEmpty.text}
                  />
                }
              >
                <ul className="space-y-3">
                  {(batches.data?.items ?? []).map((batch) => (
                    <li key={batch.id}>
                      <Link
                        to="/dashboard/company/batches/$batchId"
                        params={{ batchId: String(batch.id) }}
                        className="block rounded-2xl bg-muted p-4 transition-colors hover:bg-accent/50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-mono text-sm font-semibold">{batch.batch_code}</p>
                          <BatchBadge status={batch.status} />
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-2">
                          <Field label={t.production.totalQuantity}>
                            {formatKg(batch.total_quantity_kg)}
                          </Field>
                          <Field label={t.production.cn}>{formatNumber(batch.cn)}</Field>
                        </dl>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {formatDate(batch.created_at)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </QueryState>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="products">
          <CompanyProducts />
        </TabsContent>
      </Tabs>
    </DashLayout>
  );
}

function PlanResult({ plan }: { plan: BatchPlanOut }) {
  const targets = plan.targets as Record<string, unknown> | null;

  return (
    <Panel title={t.production.plannerTitle} action={<IndicativeBadge />}>
      {plan.blocked && (
        <div className="mb-4">
          <Notice tone="danger">{t.production.blocked}</Notice>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label={t.production.cn}>{formatNumber(plan.cn)}</Field>
        <Field label={t.production.moistureResult}>{formatPct(plan.moisture_pct)}</Field>
        {targets && (
          <>
            <Field label={t.production.cnTarget}>
              {formatNumber(targets["cn_min"] as number)} –{" "}
              {formatNumber(targets["cn_max"] as number)}
            </Field>
            <Field label={t.production.moistureTarget}>
              {formatNumber(targets["moisture_min_pct"] as number)} –{" "}
              {formatNumber(targets["moisture_max_pct"] as number)} %
            </Field>
          </>
        )}
      </dl>

      {plan.warnings.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground">
            {t.production.warnings}
          </h3>
          <ul className="mt-2 space-y-1.5">
            {plan.warnings.map((warning) => (
              <li key={warning}>
                <Notice tone="warning">{warning}</Notice>
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan.suggestions.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground">
            {t.production.suggestions}
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            {plan.suggestions.map((suggestion) => (
              <li key={suggestion}>• {suggestion}</li>
            ))}
          </ul>
        </div>
      )}

      {plan.assumptions.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground">
            {t.production.assumptions}
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {plan.assumptions.map((assumption) => (
              <li key={assumption}>• {assumption}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5">
        <Notice tone="info">{plan.disclaimer}</Notice>
      </div>
    </Panel>
  );
}
