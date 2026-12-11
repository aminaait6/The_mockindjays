/**
 * Product sheet (RF-A5): composition, laboratory status, passport.
 *
 * The lab badge is the honest one: "unverified" until an administrator has
 * checked the report (rule 13.5). The passport link and its QR code are
 * public, so this is also where a buyer gets something to show a neighbour.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { Field, LabBadge, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { OrderDialog } from "@/components/dash/OrderDialog";
import { LoadingRows, QueryState } from "@/components/dash/States";
import { Qr, passportUrl } from "@/components/site/Qr";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { ProductOut } from "@/lib/api-types";
import { formatDate, formatKg, formatNumber, formatPct, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { buyer as t, fields, productClassLabels } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/farmer/products/$productId")({
  head: () => pageHead(t.product.title, t.catalog.subtitle),
  component: ProductDetail,
});

function ProductDetail() {
  const { productId } = Route.useParams();
  return <ProductDetailView productId={productId} />;
}

/** The page, taking its id as a prop so it can be mounted on its own. */
export function ProductDetailView({ productId }: { productId: string }) {
  const id = Number(productId);
  const query = useQuery({ queryKey: keys.product(id), queryFn: () => api.getProduct(id) });

  return (
    <DashLayout
      title={query.data?.name ?? t.product.title}
      subtitle={query.data?.company_name ?? t.catalog.subtitle}
      actions={
        <Button variant="outline" className="rounded-full" asChild>
          <Link to="/dashboard/farmer/catalog">
            <ArrowLeft className="size-4" /> {t.catalog.title}
          </Link>
        </Button>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingRows rows={4} />}
      >
        {query.data && <Body product={query.data} />}
      </QueryState>
    </DashLayout>
  );
}

function Body({ product }: { product: ProductOut }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Panel
          title={product.name}
          description={product.company_name ?? undefined}
          action={<Pill tone="neutral">{productClassLabels[product.product_class]}</Pill>}
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label={fields.price}>{formatPricePerKg(product.price_per_kg_dzd)}</Field>
            <Field label={t.catalog.stock}>{formatKg(product.stock_kg)}</Field>
            <Field label={t.catalog.wilaya}>{product.wilaya ?? "—"}</Field>
            <Field label={fields.batch}>
              <span className="font-mono">{product.batch_code}</span>
            </Field>
          </dl>

          <div className="mt-5">
            <OrderDialog
              productId={product.id}
              name={product.name}
              pricePerKg={product.price_per_kg_dzd}
              stockKg={product.stock_kg}
            />
          </div>
        </Panel>

        <Panel title={t.product.composition}>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Azote (N)">{formatPct(product.composition.n_pct, 2)}</Field>
            <Field label="Phosphore (P)">{formatPct(product.composition.p_pct, 2)}</Field>
            <Field label="Potassium (K)">{formatPct(product.composition.k_pct, 2)}</Field>
            <Field label="Matiere organique">
              {formatPct(product.composition.organic_matter_pct, 1)}
            </Field>
            <Field label="pH">{formatNumber(product.composition.ph, 1)}</Field>
            <Field label="Salinite (dS/m)">{formatNumber(product.composition.ec_ds_m, 1)}</Field>
          </dl>
        </Panel>

        <Panel title={t.product.lab} action={<LabBadge verified={product.lab_verified} />}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label={t.product.lab}>{product.lab.name}</Field>
            <Field label={fields.date}>
              {product.lab.verified_at
                ? t.product.verifiedAt(formatDate(product.lab.verified_at))
                : "—"}
            </Field>
          </dl>
          {!product.lab_verified && (
            <div className="mt-4">
              <Notice tone="warning">{t.product.notVerified}</Notice>
            </div>
          )}
        </Panel>
      </div>

      <Panel title={t.product.passport} description={t.product.passportHint}>
        <Qr value={passportUrl(product.passport_slug)} code={product.batch_code} />
        <Button variant="outline" className="mt-4 w-full rounded-full" asChild>
          <Link to="/passport/$slug" params={{ slug: product.passport_slug }} target="_blank">
            {t.product.passport} <ExternalLink className="size-4" />
          </Link>
        </Button>
      </Panel>
    </div>
  );
}
