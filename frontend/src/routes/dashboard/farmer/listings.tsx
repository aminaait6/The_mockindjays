/**
 * My listings (RF-F3). Edit or close while open; read-only once reserved.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Package, Pencil, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, IndicativeBadge, ListingBadge, Notice, Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Pager } from "@/components/dash/Pager";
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
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, imageUrl, PAGE_SIZE } from "@/lib/api";
import type { ListingOut, ListingStatus } from "@/lib/api-types";
import { categoryImage } from "@/lib/images";
import { formatDate, formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys, useCategoryLabel } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import {
  disposalLabels,
  fields,
  listingStatusLabels,
  notices,
  supplier as t,
  ui,
} from "@/lib/texts";

const STATUSES: ListingStatus[] = ["open", "reserved", "collected", "closed"];

export const Route = createFileRoute("/dashboard/farmer/listings")({
  head: () => pageHead(t.listings.title, t.listings.subtitle),
  component: MyListings,
});

function MyListings() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ListingStatus | "all">("all");

  const params = {
    page,
    page_size: PAGE_SIZE,
    ...(status === "all" ? {} : { status }),
  };
  const query = useQuery({
    queryKey: keys.myListings(params),
    queryFn: () => api.myListings(params),
  });

  return (
    <DashLayout
      title={t.listings.title}
      subtitle={t.listings.subtitle}
      actions={
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as ListingStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-11 w-48 rounded-full" aria-label={ui.allStatuses}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{ui.allStatuses}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {listingStatusLabels[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingCards count={3} />}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={
          <EmptyState
            icon={Package}
            title={t.listings.empty.title}
            text={t.listings.empty.text}
            action={{ label: t.listings.empty.cta, to: "/dashboard/farmer/new" }}
          />
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(query.data?.items ?? []).map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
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
    </DashLayout>
  );
}

function ListingCard({ listing }: { listing: ListingOut }) {
  const categoryLabel = useCategoryLabel();
  const queryClient = useQueryClient();
  const photo = imageUrl(listing);
  const editable = listing.status === "open";

  const close = useMutation({
    mutationFn: () => api.updateListing(listing.id, { status: "closed" }),
    onSuccess: () => {
      toast.success(t.listings.updated);
      void queryClient.invalidateQueries({ queryKey: keys.listings });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
      <div className="relative aspect-[4/3] overflow-hidden bg-cream">
        <img
          src={photo ?? categoryImage(listing.category)}
          alt=""
          loading="lazy"
          className="size-full object-cover"
          onError={(event) => {
            event.currentTarget.src = categoryImage(listing.category);
          }}
        />
        <span className="absolute left-3 top-3">
          <Pill tone="neutral" className="bg-card/90 text-golden">
            {categoryLabel(listing.category)}
          </Pill>
        </span>
        <span className="absolute right-3 top-3">
          <ListingBadge status={listing.status} />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <dl className="grid grid-cols-2 gap-3">
          <Field label={fields.quantity}>{formatKg(listing.quantity_kg)}</Field>
          <Field label={fields.price}>{formatPricePerKg(listing.price_per_kg_dzd)}</Field>
          <Field label={fields.wilaya}>{listing.wilaya ?? "—"}</Field>
          <Field label={fields.total}>{formatDZD(listing.total_dzd)}</Field>
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="neutral">{disposalLabels[listing.disposal_method]}</Pill>
          {listing.needs_verification && <IndicativeBadge label={notices.ai} />}
          {listing.contamination_visible && (
            <Pill tone="danger">{t.create.step2.contamination}</Pill>
          )}
          {listing.offers_count != null && listing.offers_count > 0 && (
            <Pill tone="info">{t.listings.offersCount(listing.offers_count)}</Pill>
          )}
        </div>

        {listing.available_from && (
          <p className="text-xs text-muted-foreground">
            {t.create.step3.availableFrom} {formatDate(listing.available_from)}
          </p>
        )}
        {listing.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{listing.description}</p>
        )}

        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          {editable ? (
            <>
              <EditDialog listing={listing} />
              <Confirm
                title={t.listings.closeTitle}
                text={t.listings.closeText}
                confirmLabel={t.listings.close}
                destructive
                pending={close.isPending}
                onConfirm={() => close.mutate()}
              >
                <Button variant="ghost" size="sm" className="rounded-full">
                  <XCircle className="size-4" /> {t.listings.close}
                </Button>
              </Confirm>
            </>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> {t.listings.lockedHint}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function EditDialog({ listing }: { listing: ListingOut }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(String(listing.quantity_kg));
  const [price, setPrice] = useState(String(listing.price_per_kg_dzd));
  const [availableFrom, setAvailableFrom] = useState(listing.available_from ?? "");
  const [description, setDescription] = useState(listing.description ?? "");

  const save = useMutation({
    mutationFn: () =>
      api.updateListing(listing.id, {
        quantity_kg: Number(quantity),
        price_per_kg_dzd: Number(price),
        available_from: availableFrom || null,
        description: description.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t.listings.updated);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: keys.listings });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="rounded-full">
          <Pencil className="size-4" /> {t.listings.edit}
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t.listings.editTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`qty-${listing.id}`}>{t.create.step3.quantity}</Label>
              <Input
                id={`qty-${listing.id}`}
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="h-11 rounded-full px-5"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`price-${listing.id}`}>{t.create.step3.price}</Label>
              <Input
                id={`price-${listing.id}`}
                type="number"
                min={0}
                step="0.5"
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                className="h-11 rounded-full px-5"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`from-${listing.id}`}>{t.create.step3.availableFrom}</Label>
            <Input
              id={`from-${listing.id}`}
              type="date"
              value={availableFrom}
              onChange={(event) => setAvailableFrom(event.target.value)}
              className="h-11 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`desc-${listing.id}`}>{t.create.step3.description}</Label>
            <Textarea
              id={`desc-${listing.id}`}
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="rounded-2xl"
            />
          </div>
          <Notice tone="info">{t.listings.lockedHint}</Notice>
          <Button type="submit" className="h-11 w-full rounded-full" disabled={save.isPending}>
            {save.isPending ? ui.saving : ui.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
