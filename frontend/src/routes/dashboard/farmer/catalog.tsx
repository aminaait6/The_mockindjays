/**
 * Catalogue (RF-A2) with a side-by-side comparison of two or three products.
 *
 * The comparison is a plain table of the same rows for each product, because
 * what a farmer needs is to see the same number twice, not a verdict. The
 * crop filter is the backend's only agronomic rule (IA-4): it drops products
 * whose salinity is a risk for that crop; it never ranks.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Columns3, Package, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, LabBadge, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { OrderDialog } from "@/components/dash/OrderDialog";
import { Pager } from "@/components/dash/Pager";
import { EmptyState, LoadingCards, QueryState } from "@/components/dash/States";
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
import { api, PAGE_SIZE } from "@/lib/api";
import type { ProductClass, ProductOut, ProductSearchParams } from "@/lib/api-types";
import { formatKg, formatNumber, formatPct, formatPricePerKg } from "@/lib/format";
import { keys, useCrops, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { buyer as t, fields, productClassLabels, ui } from "@/lib/texts";

const CLASSES: ProductClass[] = ["compost", "amendment", "fertilizer"];
const MAX_COMPARE = 3;

export const Route = createFileRoute("/dashboard/farmer/catalog")({
  head: () => pageHead(t.catalog.title, t.catalog.subtitle),
  component: Catalog,
});

function Catalog() {
  const wilayas = useWilayas();
  const crops = useCrops();

  const [page, setPage] = useState(1);
  const [productClass, setProductClass] = useState("all");
  const [wilaya, setWilaya] = useState("all");
  const [crop, setCrop] = useState("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [compare, setCompare] = useState<ProductOut[]>([]);

  const params: ProductSearchParams = {
    page,
    page_size: PAGE_SIZE,
    ...(productClass === "all" ? {} : { class: productClass as ProductClass }),
    ...(wilaya === "all" ? {} : { wilaya }),
    ...(crop === "all" ? {} : { crop }),
    ...(maxPrice ? { max_price: Number(maxPrice) } : {}),
  };

  const query = useQuery({
    queryKey: keys.products(params),
    queryFn: () => api.products(params),
  });

  function toggleCompare(product: ProductOut) {
    setCompare((previous) => {
      if (previous.some((item) => item.id === product.id)) {
        return previous.filter((item) => item.id !== product.id);
      }
      if (previous.length >= MAX_COMPARE) {
        toast.error(t.catalog.compareFull);
        return previous;
      }
      return [...previous, product];
    });
  }

  function reset() {
    setProductClass("all");
    setWilaya("all");
    setCrop("all");
    setMaxPrice("");
    setPage(1);
  }

  return (
    <DashLayout
      title={t.catalog.title}
      subtitle={t.catalog.subtitle}
      actions={
        compare.length > 0 ? (
          <Button variant="outline" className="rounded-full" onClick={() => setCompare([])}>
            <X className="size-4" /> {t.catalog.clearCompare}
          </Button>
        ) : undefined
      }
    >
      <Panel
        title={ui.filters}
        action={
          <Button variant="ghost" size="sm" className="rounded-full" onClick={reset}>
            {ui.reset}
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="class">{t.catalog.productClass}</Label>
            <Select
              value={productClass}
              onValueChange={(value) => {
                setProductClass(value);
                setPage(1);
              }}
            >
              <SelectTrigger id="class" className="h-11 rounded-full px-5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{ui.allClasses}</SelectItem>
                {CLASSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {productClassLabels[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="wilaya">{t.catalog.wilaya}</Label>
            <Select
              value={wilaya}
              onValueChange={(value) => {
                setWilaya(value);
                setPage(1);
              }}
            >
              <SelectTrigger id="wilaya" className="h-11 rounded-full px-5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{ui.allWilayas}</SelectItem>
                {(wilayas.data ?? []).map((item) => (
                  <SelectItem key={item.code} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="crop">{t.catalog.crop}</Label>
            <Select
              value={crop}
              onValueChange={(value) => {
                setCrop(value);
                setPage(1);
              }}
            >
              <SelectTrigger id="crop" className="h-11 rounded-full px-5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{ui.allCrops}</SelectItem>
                {(crops.data ?? []).map((item) => (
                  <SelectItem key={item.code} value={item.code}>
                    {item.name_fr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="max_price">{t.catalog.maxPrice}</Label>
            <Input
              id="max_price"
              type="number"
              min={0}
              step="0.5"
              value={maxPrice}
              onChange={(event) => {
                setMaxPrice(event.target.value);
                setPage(1);
              }}
              className="h-11 rounded-full px-5"
            />
          </div>
        </div>
      </Panel>

      {compare.length >= 2 && (
        <div className="mt-6">
          <CompareTable products={compare} onRemove={toggleCompare} />
        </div>
      )}

      {compare.length === 1 && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Columns3 className="size-4" /> {t.catalog.compareHint}
        </p>
      )}

      <div className="mt-6">
        <QueryState
          isPending={query.isPending}
          error={query.error}
          refetch={() => void query.refetch()}
          loading={<LoadingCards count={6} />}
          isEmpty={(query.data?.items.length ?? 0) === 0}
          empty={
            <EmptyState
              icon={Package}
              title={t.catalog.empty.title}
              text={t.catalog.empty.text}
              action={{ label: ui.reset, onClick: reset }}
            />
          }
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {(query.data?.items ?? []).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                selected={compare.some((item) => item.id === product.id)}
                onToggle={() => toggleCompare(product)}
              />
            ))}
          </div>
        </QueryState>

        {query.data && (
          <Pager
            page={query.data.page}
            pageSize={query.data.page_size}
            total={query.data.total}
            onChange={setPage}
            pending={query.isFetching}
          />
        )}
      </div>
    </DashLayout>
  );
}

function ProductCard({
  product,
  selected,
  onToggle,
}: {
  product: ProductOut;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-5 shadow-soft transition-transform hover:-translate-y-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Pill tone="neutral">{productClassLabels[product.product_class]}</Pill>
          <h3 className="mt-2 font-display text-lg font-semibold">{product.name}</h3>
          <p className="text-xs text-muted-foreground">{product.company_name}</p>
        </div>
        <label
          className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground"
          htmlFor={`cmp-${product.id}`}
        >
          <Checkbox id={`cmp-${product.id}`} checked={selected} onCheckedChange={onToggle} />
          {t.catalog.compare}
        </label>
      </div>

      <div className="mt-3">
        <LabBadge verified={product.lab_verified} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Field label={fields.price}>{formatPricePerKg(product.price_per_kg_dzd)}</Field>
        <Field label={t.catalog.stock}>{formatKg(product.stock_kg)}</Field>
      </dl>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-muted p-3">
        <Field label="N">{formatPct(product.composition.n_pct, 2)}</Field>
        <Field label="P">{formatPct(product.composition.p_pct, 2)}</Field>
        <Field label="K">{formatPct(product.composition.k_pct, 2)}</Field>
      </dl>

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <OrderDialog
          productId={product.id}
          name={product.name}
          pricePerKg={product.price_per_kg_dzd}
          stockKg={product.stock_kg}
        />
        <Button variant="outline" className="min-h-11 rounded-full" asChild>
          <Link
            to="/dashboard/farmer/products/$productId"
            params={{ productId: String(product.id) }}
          >
            {t.advisor.details}
          </Link>
        </Button>
      </div>
    </article>
  );
}

function CompareTable({
  products,
  onRemove,
}: {
  products: ProductOut[];
  onRemove: (product: ProductOut) => void;
}) {
  const rows: { label: string; value: (product: ProductOut) => string }[] = [
    { label: t.catalog.productClass, value: (p) => productClassLabels[p.product_class] },
    { label: fields.price, value: (p) => formatPricePerKg(p.price_per_kg_dzd) },
    { label: t.catalog.stock, value: (p) => formatKg(p.stock_kg) },
    { label: t.catalog.producer, value: (p) => p.company_name ?? "—" },
    { label: t.catalog.wilaya, value: (p) => p.wilaya ?? "—" },
    { label: "N (%)", value: (p) => formatPct(p.composition.n_pct, 2) },
    { label: "P (%)", value: (p) => formatPct(p.composition.p_pct, 2) },
    { label: "K (%)", value: (p) => formatPct(p.composition.k_pct, 2) },
    {
      label: "MO (%)",
      value: (p) => formatPct(p.composition.organic_matter_pct, 1),
    },
    { label: "pH", value: (p) => formatNumber(p.composition.ph, 1) },
    { label: "CE (dS/m)", value: (p) => formatNumber(p.composition.ec_ds_m, 1) },
    { label: t.product.lab, value: (p) => p.lab.name },
  ];

  return (
    <Panel title={t.catalog.compareTitle} description={t.catalog.compareHint}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-40 px-2 py-3 text-left text-xs uppercase tracking-wider text-muted-foreground">
                &nbsp;
              </th>
              {products.map((product) => (
                <th key={product.id} className="px-2 py-3 text-left align-top">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold">{product.name}</p>
                      <div className="mt-1">
                        <LabBadge verified={product.lab_verified} />
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-full"
                      onClick={() => onRemove(product)}
                    >
                      <X className="size-4" />
                      <span className="sr-only">{ui.cancel}</span>
                    </Button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-border">
                <th className="px-2 py-3 text-left font-normal text-muted-foreground">
                  {row.label}
                </th>
                {products.map((product) => (
                  <td key={product.id} className="px-2 py-3 font-medium tabular-nums">
                    {row.value(product)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-border">
              <th className="px-2 py-3 text-left font-normal text-muted-foreground">&nbsp;</th>
              {products.map((product) => (
                <td key={product.id} className="px-2 py-3">
                  <OrderDialog
                    productId={product.id}
                    name={product.name}
                    pricePerKg={product.price_per_kg_dzd}
                    stockKg={product.stock_kg}
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
