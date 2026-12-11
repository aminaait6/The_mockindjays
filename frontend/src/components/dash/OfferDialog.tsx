/**
 * Making a purchase offer (RF-E4), from a match or from the marketplace.
 *
 * The quantity is the listing's own — the API buys a listing whole — so the
 * only decision is the price per kg. The total is shown live, and recomputed
 * server-side anyway.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Handshake } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, Pill } from "@/components/dash/Badges";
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
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { company as t, fields } from "@/lib/texts";

export function OfferDialog({
  listingId,
  category,
  quantityKg,
  askingPricePerKg,
  wilaya,
  trigger,
}: {
  listingId: number;
  category: string | null;
  quantityKg: number;
  askingPricePerKg?: number | null | undefined;
  wilaya?: string | null | undefined;
  trigger?: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(askingPricePerKg != null ? String(askingPricePerKg) : "");
  const [message, setMessage] = useState("");

  const send = useMutation({
    mutationFn: () =>
      api.createOffer({
        listing_id: listingId,
        price_per_kg_dzd: Number(price),
        message: message.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t.offer.success);
      setOpen(false);
      setMessage("");
      void queryClient.invalidateQueries({ queryKey: keys.offers });
      void queryClient.invalidateQueries({ queryKey: keys.listings });
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const total = quantityKg * Number(price || 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="min-h-11 rounded-full">
            <Handshake className="size-4" /> {t.matches.offer}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t.offer.title}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate();
          }}
        >
          <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4">
            <Field label={fields.category}>{category ?? "—"}</Field>
            <Field label={fields.quantity}>{formatKg(quantityKg)}</Field>
            <Field label={fields.wilaya}>{wilaya ?? "—"}</Field>
            <Field label={t.offer.askingPrice}>
              {askingPricePerKg != null ? formatPricePerKg(askingPricePerKg) : "—"}
            </Field>
          </dl>

          <div className="space-y-2">
            <Label htmlFor={`price-${listingId}`}>{t.offer.yourPrice}</Label>
            <Input
              id={`price-${listingId}`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.5"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>

          {total > 0 && (
            <Pill tone="info">
              {t.offer.total} : {formatDZD(total)}
            </Pill>
          )}

          <div className="space-y-2">
            <Label htmlFor={`message-${listingId}`}>{t.offer.message}</Label>
            <Textarea
              id={`message-${listingId}`}
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t.offer.messageHint}
              className="rounded-2xl"
            />
          </div>

          <Button type="submit" className="h-12 w-full rounded-full" disabled={send.isPending}>
            {send.isPending ? t.offer.pending : t.offer.submit}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
