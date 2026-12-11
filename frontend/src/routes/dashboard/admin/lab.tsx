/**
 * Laboratory reports to verify (RF-AD2).
 *
 * This is the gate of rule 13.5: a product stays "unverified" until an
 * administrator validates its report, and only then does the fertilizer
 * substitution appear in the impact reports of its batch. Both directions are
 * confirmed, and the dialog says what the decision changes downstream.
 *
 * The composition shown here is the company's declaration — the point of the
 * check is to compare it against the PDF — so it is labelled as declared.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, ExternalLink, FileCheck2, ShieldX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, LabBadge, Notice, Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { EmptyState, LoadingCards, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import type { ProductOut } from "@/lib/api-types";
import { formatDate, formatKg, formatNumber, formatPct, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { admin as t, fields, productClassLabels } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/admin/lab")({
  head: () => pageHead(t.lab.title, t.lab.subtitle),
  component: AdminLab,
});

function AdminLab() {
  const [showVerified, setShowVerified] = useState(false);
  const query = useQuery({
    queryKey: keys.products({ page_size: 100 }),
    queryFn: () => api.products({ page_size: 100 }),
  });

  const all = query.data?.items ?? [];
  const pending = all.filter((product) => !product.lab_verified);
  const verified = all.filter((product) => product.lab_verified);
  const shown = showVerified ? verified : pending;

  return (
    <DashLayout
      title={t.lab.title}
      subtitle={t.lab.subtitle}
      actions={
        <div className="flex gap-2">
          <Button
            variant={showVerified ? "outline" : "default"}
            className="rounded-full"
            onClick={() => setShowVerified(false)}
          >
            {t.lab.pending} ({pending.length})
          </Button>
          <Button
            variant={showVerified ? "default" : "outline"}
            className="rounded-full"
            onClick={() => setShowVerified(true)}
          >
            {t.lab.verified} ({verified.length})
          </Button>
        </div>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingCards count={3} />}
        isEmpty={shown.length === 0}
        empty={<EmptyState icon={FileCheck2} {...t.lab.empty} />}
      >
        <div className="grid gap-4 xl:grid-cols-2">
          {shown.map((product) => (
            <LabCard key={product.id} product={product} />
          ))}
        </div>
      </QueryState>
    </DashLayout>
  );
}

function LabCard({ product }: { product: ProductOut }) {
  const queryClient = useQueryClient();

  const verify = useMutation({
    mutationFn: (verified: boolean) => api.verifyLabReport(product.id, verified),
    onSuccess: () => {
      toast.success(t.lab.updated);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["impact"] });
      void queryClient.invalidateQueries({ queryKey: keys.adminStats() });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <article className="rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Pill tone="neutral">{productClassLabels[product.product_class]}</Pill>
          <h3 className="mt-2 font-display text-lg font-semibold">{product.name}</h3>
          <p className="text-xs text-muted-foreground">
            {product.company_name} · <span className="font-mono">{product.batch_code}</span>
          </p>
        </div>
        <LabBadge verified={product.lab_verified} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={fields.price}>{formatPricePerKg(product.price_per_kg_dzd)}</Field>
        <Field label={fields.stock}>{formatKg(product.stock_kg)}</Field>
        <Field label={t.lab.title}>{product.lab.name}</Field>
        <Field label={fields.date}>
          {product.lab.verified_at ? formatDate(product.lab.verified_at) : "—"}
        </Field>
      </dl>

      <h4 className="mt-5 text-xs uppercase tracking-wider text-muted-foreground">
        {t.lab.composition}
      </h4>
      <dl className="mt-2 grid grid-cols-3 gap-2 rounded-2xl bg-muted p-3">
        <Field label="N">{formatPct(product.composition.n_pct, 2)}</Field>
        <Field label="P">{formatPct(product.composition.p_pct, 2)}</Field>
        <Field label="K">{formatPct(product.composition.k_pct, 2)}</Field>
        <Field label="MO">{formatPct(product.composition.organic_matter_pct, 1)}</Field>
        <Field label="pH">{formatNumber(product.composition.ph, 1)}</Field>
        <Field label="CE">{formatNumber(product.composition.ec_ds_m, 1)}</Field>
      </dl>

      {/* The API stores the PDF but exposes no route to read it, by design:
          the lab-reports bucket is never served over HTTP. Say so rather than
          offer a link that cannot work. */}
      <div className="mt-4">
        <Notice tone="warning">{t.lab.noReport}</Notice>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {product.lab_verified ? (
          <Confirm
            title={t.lab.unverifyTitle}
            text={t.lab.unverifyText}
            confirmLabel={t.lab.unverify}
            destructive
            pending={verify.isPending}
            onConfirm={() => verify.mutate(false)}
          >
            <Button variant="outline" size="sm" className="min-h-11 rounded-full">
              <ShieldX className="size-4" /> {t.lab.unverify}
            </Button>
          </Confirm>
        ) : (
          <Confirm
            title={t.lab.verifyTitle}
            text={t.lab.verifyText}
            confirmLabel={t.lab.verify}
            pending={verify.isPending}
            onConfirm={() => verify.mutate(true)}
          >
            <Button size="sm" className="min-h-11 rounded-full">
              <BadgeCheck className="size-4" /> {t.lab.verify}
            </Button>
          </Confirm>
        )}

        <Button variant="ghost" size="sm" className="min-h-11 rounded-full" asChild>
          <Link to="/passport/$slug" params={{ slug: product.passport_slug }} target="_blank">
            {t.lab.passport} <ExternalLink className="size-3" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
