/**
 * Batch detail (RF-E7): its materials, its recorded steps, its status.
 *
 * The status only moves forward (rule 13.5), so only the next step is offered.
 * A completed batch is what a product can be published from (rule 13.5), and
 * the page says so with the button that does it.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Package, Play, Plus, SquareCheckBig } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BatchBadge, Field, IndicativeBadge, Notice, Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import type { BatchDetailOut, BatchStatus } from "@/lib/api-types";
import { formatDate, formatDateTime, formatKg, formatNumber, formatPct } from "@/lib/format";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, processTypeLabels, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/batches/$batchId")({
  head: () => pageHead(t.batch.subtitle, t.batch.subtitle),
  component: BatchDetail,
});

function BatchDetail() {
  const { batchId } = Route.useParams();
  return <BatchDetailView batchId={batchId} />;
}

/** The page, taking its id as a prop so it can be mounted on its own. */
export function BatchDetailView({ batchId }: { batchId: string }) {
  const id = Number(batchId);
  const query = useQuery({ queryKey: keys.batch(id), queryFn: () => api.getBatch(id) });

  return (
    <DashLayout
      title={query.data ? t.batch.title(query.data.batch_code) : t.production.title}
      subtitle={t.batch.subtitle}
      actions={
        <Button variant="outline" className="rounded-full" asChild>
          <Link to="/dashboard/company/production">{t.production.title}</Link>
        </Button>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingRows rows={5} />}
      >
        {query.data && <Body batch={query.data} />}
      </QueryState>
    </DashLayout>
  );
}

function Body({ batch }: { batch: BatchDetailOut }) {
  const categoryLabel = useCategoryLabel();
  const queryClient = useQueryClient();
  const targets = batch.targets as Record<string, unknown> | null;

  const setStatus = useMutation({
    mutationFn: (status: BatchStatus) => api.setBatchStatus(batch.id, status),
    onSuccess: () => {
      toast.success(t.batch.statusChanged);
      void queryClient.invalidateQueries({ queryKey: ["batches"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      {/* Identity and mix */}
      <Panel
        title={batch.batch_code}
        description={processTypeLabels[batch.process_type] ?? batch.process_type}
        action={
          <div className="flex items-center gap-2">
            <BatchBadge status={batch.status} />
            <IndicativeBadge />
          </div>
        }
      >
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label={t.production.totalQuantity}>{formatKg(batch.total_quantity_kg)}</Field>
          <Field label={t.production.cn}>{formatNumber(batch.cn)}</Field>
          <Field label={t.production.moistureResult}>{formatPct(batch.moisture_pct)}</Field>
          <Field label={fields.createdAt}>{formatDate(batch.created_at)}</Field>
          {targets && (
            <>
              <Field label="C/N cible">
                {formatNumber(targets["cn_min"] as number)} –{" "}
                {formatNumber(targets["cn_max"] as number)}
              </Field>
              <Field label="Humidite cible">
                {formatNumber(targets["moisture_min_pct"] as number)} –{" "}
                {formatNumber(targets["moisture_max_pct"] as number)} %
              </Field>
            </>
          )}
          {batch.completed_at && (
            <Field label={t.batch.toCompleted}>{formatDate(batch.completed_at)}</Field>
          )}
        </dl>

        {batch.blocked && (
          <div className="mt-4">
            <Notice tone="danger">{t.production.blocked}</Notice>
          </div>
        )}

        {batch.warnings.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {batch.warnings.map((warning) => (
              <li key={warning}>
                <Notice tone="warning">{warning}</Notice>
              </li>
            ))}
          </ul>
        )}

        {batch.assumptions.length > 0 && (
          <div className="mt-4">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.production.assumptions}
            </h3>
            <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
              {batch.assumptions.map((assumption) => (
                <li key={assumption}>• {assumption}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {batch.status === "planned" && (
            <Button
              className="min-h-11 rounded-full"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate("in_progress")}
            >
              <Play className="size-4" /> {t.batch.toInProgress}
            </Button>
          )}
          {batch.status === "in_progress" && (
            <Confirm
              title={t.batch.toCompleted}
              text={t.batch.forwardOnly}
              confirmLabel={t.batch.toCompleted}
              pending={setStatus.isPending}
              onConfirm={() => setStatus.mutate("completed")}
            >
              <Button className="min-h-11 rounded-full">
                <SquareCheckBig className="size-4" /> {t.batch.toCompleted}
              </Button>
            </Confirm>
          )}
          {batch.status === "completed" && (
            <Button variant="outline" className="min-h-11 rounded-full" asChild>
              <Link to="/dashboard/company/production">
                <Package className="size-4" /> {t.batch.publishProduct}
              </Link>
            </Button>
          )}
          {batch.status !== "completed" && (
            <p className="self-center text-xs text-muted-foreground">{t.batch.forwardOnly}</p>
          )}
          {batch.status === "completed" && (
            <p className="self-center text-xs text-muted-foreground">{t.batch.completedHint}</p>
          )}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={t.batch.inputs}>
          <ul className="divide-y divide-border">
            {batch.inputs.map((input) => (
              <li key={input.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {input.category_code ? categoryLabel(input.category_code) : ui.unknown}
                  </p>
                  <div className="flex items-center gap-2">
                    <Pill tone={input.manual_entry ? "neutral" : "positive"}>
                      {input.manual_entry ? t.production.manual : t.production.purchased}
                    </Pill>
                    {input.contamination_visible && (
                      <Pill tone="danger">{t.production.contamination}</Pill>
                    )}
                  </div>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2">
                  <Field label={t.production.quantity}>{formatKg(input.quantity_kg)}</Field>
                  <Field label={t.production.moisture}>{formatPct(input.moisture_pct)}</Field>
                </dl>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t.batch.records} action={<AddRecord batchId={batch.id} />}>
          {batch.records.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.batch.recordsEmpty}</p>
          ) : (
            <ol className="space-y-2">
              {batch.records.map((record) => (
                <li key={record.id} className="rounded-2xl bg-muted p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">{record.step}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(record.created_at)}
                    </p>
                  </div>
                  {record.notes && (
                    <p className="mt-1 text-sm text-muted-foreground">{record.notes}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}

function AddRecord({ batchId }: { batchId: number }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState("");
  const [notes, setNotes] = useState("");

  const add = useMutation({
    mutationFn: () =>
      api.addBatchRecord(batchId, { step: step.trim(), notes: notes.trim() || null }),
    onSuccess: () => {
      toast.success(t.batch.recordAdded);
      setStep("");
      setNotes("");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: keys.batch(batchId) });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (!open) {
    return (
      <Button size="sm" variant="outline" className="rounded-full" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> {t.batch.addRecord}
      </Button>
    );
  }

  return (
    <form
      className="w-full space-y-3 rounded-2xl border border-border bg-muted/40 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`step-${batchId}`}>{t.batch.step}</Label>
        <Input
          id={`step-${batchId}`}
          required
          value={step}
          onChange={(event) => setStep(event.target.value)}
          placeholder={t.batch.stepPlaceholder}
          className="h-11 rounded-full px-4"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`notes-${batchId}`}>{t.batch.notes}</Label>
        <Textarea
          id={`notes-${batchId}`}
          rows={2}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="rounded-2xl"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="rounded-full" disabled={add.isPending}>
          <ClipboardList className="size-4" /> {ui.save}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="rounded-full"
          onClick={() => setOpen(false)}
        >
          {ui.cancel}
        </Button>
      </div>
    </form>
  );
}
