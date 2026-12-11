/**
 * My products (RF-E8, RF-E9).
 *
 * A product can only be published from a completed batch and stays
 * "unverified" until an administrator validates the laboratory report
 * (rule 13.5) — the badge says exactly that, and nothing on this page ever
 * calls a composition verified on the company's word.
 *
 * `GET /products` is the shared catalogue, so "mine" is the products whose
 * batch is one of mine (`GET /batches` only ever returns my own).
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Package, Pencil, Plus, QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, LabBadge, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { EmptyState, LoadingCards, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage } from "@/lib/api";
import type { ProductClass, ProductOut } from "@/lib/api-types";
import { formatDate, formatKg, formatNumber, formatPct, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, productClassLabels, ui } from "@/lib/texts";

const CLASSES: ProductClass[] = ["compost", "amendment", "fertilizer"];
const MAX_PDF_BYTES = 10 * 1024 * 1024;

export const Route = createFileRoute("/dashboard/company/products")({
  head: () => pageHead(t.products.title, t.products.subtitle),
  component: Products,
});

function Products() {
  const batches = useQuery({
    queryKey: keys.batches({ page_size: 100 }),
    queryFn: () => api.batches({ page_size: 100 }),
  });
  const products = useQuery({
    queryKey: keys.products({ page_size: 100 }),
    queryFn: () => api.products({ page_size: 100 }),
  });

  const myBatchIds = new Set((batches.data?.items ?? []).map((batch) => batch.id));
  const mine = (products.data?.items ?? []).filter((product) => myBatchIds.has(product.batch_id));
  const completed = (batches.data?.items ?? []).filter((batch) => batch.status === "completed");

  return (
    <DashLayout
      title={t.products.title}
      subtitle={t.products.subtitle}
      actions={<PublishDialog batches={completed} />}
    >
      <QueryState
        isPending={products.isPending || batches.isPending}
        error={products.error ?? batches.error}
        refetch={() => void products.refetch()}
        loading={<LoadingCards count={3} />}
        isEmpty={mine.length === 0}
        empty={
          <EmptyState
            icon={Package}
            title={t.products.empty.title}
            text={t.products.empty.text}
            action={{ label: t.products.empty.cta, to: "/dashboard/company/production" }}
          />
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </QueryState>
    </DashLayout>
  );
}

function ProductCard({ product }: { product: ProductOut }) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Pill tone="neutral">{productClassLabels[product.product_class]}</Pill>
          <h3 className="mt-2 font-display text-lg font-semibold">{product.name}</h3>
          <p className="font-mono text-xs text-muted-foreground">{product.batch_code}</p>
        </div>
      </div>

      <div className="mt-3">
        <LabBadge verified={product.lab_verified} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Field label={fields.price}>{formatPricePerKg(product.price_per_kg_dzd)}</Field>
        <Field label={t.products.stock}>{formatKg(product.stock_kg)}</Field>
      </dl>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-muted p-3">
        <Field label="N">{formatPct(product.composition.n_pct, 2)}</Field>
        <Field label="P">{formatPct(product.composition.p_pct, 2)}</Field>
        <Field label="K">{formatPct(product.composition.k_pct, 2)}</Field>
        <Field label="MO">{formatPct(product.composition.organic_matter_pct, 1)}</Field>
        <Field label="pH">{formatNumber(product.composition.ph, 1)}</Field>
        <Field label="CE">{formatNumber(product.composition.ec_ds_m, 1)}</Field>
      </dl>

      <p className="mt-3 text-xs text-muted-foreground">
        {product.lab.name}
        {product.lab.verified_at && ` · ${formatDate(product.lab.verified_at)}`}
      </p>

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <EditDialog product={product} />
        <Button variant="outline" size="sm" className="rounded-full" asChild>
          <Link to="/passport/$slug" params={{ slug: product.passport_slug }} target="_blank">
            <QrCode className="size-4" /> {t.products.passport}
            <ExternalLink className="size-3" />
          </Link>
        </Button>
      </div>
    </article>
  );
}

function EditDialog({ product }: { product: ProductOut }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(String(product.price_per_kg_dzd));
  const [stock, setStock] = useState(String(product.stock_kg));

  const save = useMutation({
    mutationFn: () =>
      api.updateProduct(product.id, {
        price_per_kg_dzd: Number(price),
        stock_kg: Number(stock),
      }),
    onSuccess: () => {
      toast.success(t.products.updated);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="rounded-full">
          <Pencil className="size-4" /> {t.products.priceAndStock}
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t.products.editTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor={`price-${product.id}`}>{t.products.price}</Label>
            <Input
              id={`price-${product.id}`}
              type="number"
              min={0}
              step="0.5"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`stock-${product.id}`}>{t.products.stock}</Label>
            <Input
              id={`stock-${product.id}`}
              type="number"
              min={0}
              step={10}
              required
              value={stock}
              onChange={(event) => setStock(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <Button type="submit" className="h-12 w-full rounded-full" disabled={save.isPending}>
            {save.isPending ? ui.saving : ui.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PublishDialog({ batches }: { batches: { id: number; batch_code: string }[] }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [batchId, setBatchId] = useState("");
  const [name, setName] = useState("");
  const [productClass, setProductClass] = useState<ProductClass>("compost");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [n, setN] = useState("");
  const [p, setP] = useState("");
  const [k, setK] = useState("");
  const [om, setOm] = useState("");
  const [ph, setPh] = useState("");
  const [ec, setEc] = useState("");
  const [labName, setLabName] = useState("");
  const [report, setReport] = useState<File | null>(null);

  const publish = useMutation({
    mutationFn: () => {
      if (!report) throw new Error(t.products.labReportHint);
      return api.publishProduct({
        batch_id: Number(batchId),
        name: name.trim(),
        product_class: productClass,
        price_per_kg_dzd: Number(price),
        stock_kg: Number(stock),
        n_pct: Number(n),
        p_pct: Number(p),
        k_pct: Number(k),
        organic_matter_pct: Number(om),
        ph: Number(ph),
        ec_ds_m: Number(ec),
        lab_name: labName.trim(),
        lab_report: report,
      });
    },
    onSuccess: () => {
      toast.success(t.products.published);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full" disabled={batches.length === 0}>
          <Plus className="size-4" /> {t.products.publishTitle}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.products.publishTitle}</DialogTitle>
        </DialogHeader>

        {batches.length === 0 ? (
          <Notice tone="info">{t.products.noCompletedBatch}</Notice>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              publish.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="batch">{t.products.batch}</Label>
              <Select value={batchId} onValueChange={setBatchId}>
                <SelectTrigger id="batch" className="h-12 rounded-full px-5">
                  <SelectValue placeholder={t.products.batchPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  {batches.map((batch) => (
                    <SelectItem key={batch.id} value={String(batch.id)}>
                      {batch.batch_code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">{t.products.name}</Label>
              <Input
                id="name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-12 rounded-full px-5"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="class">{t.products.productClass}</Label>
              <Select
                value={productClass}
                onValueChange={(value) => setProductClass(value as ProductClass)}
              >
                <SelectTrigger id="class" className="h-12 rounded-full px-5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLASSES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {productClassLabels[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="px-1 text-xs text-muted-foreground">{t.products.classHint}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">{t.products.price}</Label>
                <Input
                  id="price"
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="stock">{t.products.stock}</Label>
                <Input
                  id="stock"
                  type="number"
                  min={0}
                  step={10}
                  required
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>
            </div>

            <fieldset className="space-y-3 rounded-3xl border border-border p-4">
              <legend className="px-1 text-sm font-medium">{t.products.composition}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    [t.products.n, n, setN, "0.01"],
                    [t.products.p, p, setP, "0.01"],
                    [t.products.k, k, setK, "0.01"],
                    [t.products.om, om, setOm, "0.1"],
                    [t.products.ph, ph, setPh, "0.1"],
                    [t.products.ec, ec, setEc, "0.1"],
                  ] as const
                ).map(([label, value, set, step]) => (
                  <div key={label} className="space-y-1.5">
                    <Label htmlFor={`comp-${label}`} className="text-xs">
                      {label}
                    </Label>
                    <Input
                      id={`comp-${label}`}
                      type="number"
                      min={0}
                      step={step}
                      required
                      value={value}
                      onChange={(event) => set(event.target.value)}
                      className="h-11 rounded-full px-4"
                    />
                  </div>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="lab_name">{t.products.labName}</Label>
              <Input
                id="lab_name"
                required
                value={labName}
                onChange={(event) => setLabName(event.target.value)}
                className="h-12 rounded-full px-5"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="lab_report">{t.products.labReport}</Label>
              <Input
                id="lab_report"
                type="file"
                accept="application/pdf"
                required
                className="h-12 rounded-2xl px-4 py-3"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (file && file.size > MAX_PDF_BYTES) {
                    toast.error(t.products.labReportHint);
                    setReport(null);
                    return;
                  }
                  setReport(file);
                }}
              />
              <p className="px-1 text-xs text-muted-foreground">{t.products.labReportHint}</p>
            </div>

            <Notice tone="warning">{t.products.published}</Notice>

            <Button
              type="submit"
              className="h-12 w-full rounded-full"
              disabled={publish.isPending || !batchId || !report}
            >
              {publish.isPending ? ui.saving : t.products.publish}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
