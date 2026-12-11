/**
 * The public batch passport (SRS section 12, GET /passport/{slug}).
 *
 * No account, no token: this is the page behind the QR code printed on a bag.
 * It shows the five stages in the specified order and nothing personal — the
 * supplier's name arrives already masked when the farmer asked for it.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Beaker, Factory, MapPin, Truck, Wheat } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, LabBadge, Notice, Pill } from "@/components/dash/Badges";
import { ErrorState, LoadingRows } from "@/components/dash/States";
import { PageHeader } from "@/components/site/Cards";
import { Qr, passportUrl } from "@/components/site/Qr";
import { SiteLayout } from "@/components/site/SiteLayout";
import { api, ApiError } from "@/lib/api";
import type { PassportOut } from "@/lib/api-types";
import { formatDate, formatKg, formatNumber, formatPct } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { passport as t, productClassLabels } from "@/lib/texts";

export const Route = createFileRoute("/passport/$slug")({
  head: () => pageHead(t.eyebrow, t.subtitle),
  component: PassportPage,
});

function PassportPage() {
  const { slug } = Route.useParams();
  return <PassportView slug={slug} />;
}

/**
 * The page itself, taking its slug as a prop.
 *
 * Split from the route so it can be mounted without the generated route tree:
 * the whole public passport is worth testing, and a route component that
 * reads its own params cannot be rendered on its own.
 */
export function PassportView({ slug }: { slug: string }) {
  const query = useQuery({
    queryKey: keys.passport(slug),
    queryFn: () => api.passport(slug),
    retry: false,
  });

  const notFound = query.error instanceof ApiError && query.error.status === 404;

  return (
    <SiteLayout>
      <PageHeader
        eyebrow={t.eyebrow}
        title={query.data ? t.title(query.data.batch_code) : t.eyebrow}
        text={t.subtitle}
      />
      <section className="mx-auto max-w-5xl px-6 py-16">
        {query.isPending && <LoadingRows rows={5} />}

        {notFound && (
          <div className="rounded-3xl border border-dashed border-border bg-muted/40 p-10 text-center">
            <h2 className="font-display text-xl font-semibold">{t.notFound.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t.notFound.text}</p>
            <Button asChild className="mt-5 rounded-full">
              <Link to="/">{t.notFound.cta}</Link>
            </Button>
          </div>
        )}

        {query.error && !notFound && (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}

        {query.data && <PassportBody data={query.data} slug={slug} />}
      </section>
    </SiteLayout>
  );
}

function Stage({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-primary">
        <Icon className="size-5 text-secondary" />
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function PassportBody({ data, slug }: { data: PassportOut; slug: string }) {
  const url = passportUrl(slug);

  return (
    <div className="space-y-6">
      {/* Identity and QR */}
      <div className="grid gap-6 rounded-3xl border border-border bg-flax-gradient p-6 shadow-soft md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <Pill tone="info">{productClassLabels[data.class]}</Pill>
          <h2 className="mt-3 font-display text-2xl font-semibold text-primary md:text-3xl">
            {data.product}
          </h2>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{data.batch_code}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <LabBadge verified={data.quality.lab.verified} />
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                toast.success(t.linkCopied);
              }}
            >
              {t.copyLink}
            </Button>
          </div>
        </div>
        <Qr value={url} code={data.batch_code} caption={t.qr} />
      </div>

      {/* 1 — Origin */}
      <Stage title={t.stages.origin} icon={Wheat}>
        {data.origin.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.origin.map((row, index) => (
              <li key={index} className="grid gap-2 py-3 sm:grid-cols-3">
                <Field label={t.category}>{row.category ?? "—"}</Field>
                <Field label={t.wilaya}>{row.wilaya ?? "—"}</Field>
                <Field label={t.month}>{row.month ?? "—"}</Field>
              </li>
            ))}
          </ul>
        )}
      </Stage>

      {/* 2 — Collection */}
      <Stage title={t.stages.collection} icon={Truck}>
        {data.collection.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.collection.map((row, index) => (
              <li key={index} className="grid gap-2 py-3 sm:grid-cols-2">
                <Field label={t.quantity}>{formatKg(row.quantity_kg)}</Field>
                {/* The API always answers "masked": section 12 forbids a name here. */}
                <Field label={t.supplier} hint={t.masked}>
                  •••
                </Field>
              </li>
            ))}
          </ul>
        )}
      </Stage>

      {/* 3 — Transformation */}
      <Stage title={t.stages.transformation} icon={Factory}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label={t.company}>{data.transformation.company ?? "—"}</Field>
          <Field label={t.process}>{data.transformation.process}</Field>
        </dl>
        <h3 className="mt-5 text-xs uppercase tracking-wider text-muted-foreground">{t.steps}</h3>
        {data.transformation.steps.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t.noSteps}</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {data.transformation.steps.map((step, index) => (
              <li
                key={index}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-muted px-4 py-2.5 text-sm"
              >
                <span className="font-medium">{step.step}</span>
                <span className="text-xs text-muted-foreground">{formatDate(step.date)}</span>
              </li>
            ))}
          </ol>
        )}
      </Stage>

      {/* 4 — Quality */}
      <Stage title={t.stages.quality} icon={Beaker}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="N">{formatPct(data.quality.composition.n_pct, 2)}</Field>
          <Field label="P">{formatPct(data.quality.composition.p_pct, 2)}</Field>
          <Field label="K">{formatPct(data.quality.composition.k_pct, 2)}</Field>
          <Field label="MO">{formatPct(data.quality.composition.organic_matter_pct, 1)}</Field>
          <Field label="pH">{formatNumber(data.quality.composition.ph, 1)}</Field>
          <Field label="CE">{formatNumber(data.quality.composition.ec_ds_m, 1)} dS/m</Field>
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <LabBadge verified={data.quality.lab.verified} />
          <span className="text-sm text-muted-foreground">
            {data.quality.lab.name}
            {data.quality.lab.verified_at && ` · ${formatDate(data.quality.lab.verified_at)}`}
          </span>
        </div>
        {!data.quality.lab.verified && (
          <Notice tone="warning" title={t.labUnverified}>
            <p>{t.subtitle}</p>
          </Notice>
        )}
      </Stage>

      {/* 5 — Destination */}
      <Stage title={t.stages.destination} icon={MapPin}>
        {data.destination ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label={t.destinationWilaya}>{data.destination.wilaya ?? "—"}</Field>
            <Field label={t.destinationDate}>{formatDate(data.destination.date)}</Field>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">{t.noDestination}</p>
        )}
      </Stage>

      {data.notes.length > 0 && (
        <Notice tone="info">
          <ul className="space-y-1">
            {data.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}
