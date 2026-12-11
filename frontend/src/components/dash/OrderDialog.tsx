/**
 * Placing an order (RF-A6). One product per order, as the API models it.
 *
 * The total shown while typing is an estimate; the one that counts comes back
 * from the server, which recomputes it at the current price (rule 13.8). The
 * toast repeats the server's figure so the two are never confused.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShoppingBasket } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, Notice } from "@/components/dash/Badges";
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
import { api, errorMessage } from "@/lib/api";
import { formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { buyer as t } from "@/lib/texts";

export function OrderDialog({
  productId,
  name,
  pricePerKg,
  stockKg,
  trigger,
}: {
  productId: number;
  name: string;
  pricePerKg: number;
  stockKg: number;
  trigger?: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");

  const place = useMutation({
    mutationFn: () => api.placeOrder(productId, Number(quantity)),
    onSuccess: (order) => {
      toast.success(t.order.success(formatDZD(order.total_dzd)));
      setOpen(false);
      setQuantity("");
      void queryClient.invalidateQueries({ queryKey: keys.orders });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const asked = Number(quantity || 0);
  const tooMuch = asked > stockKg;
  const soldOut = stockKg <= 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="min-h-11 rounded-full" disabled={soldOut}>
            <ShoppingBasket className="size-4" />
            {soldOut ? t.product.outOfStock : t.order.submit}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t.order.title}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            place.mutate();
          }}
        >
          <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4">
            <Field label={t.order.product}>{name}</Field>
            <Field label={t.order.unitPrice}>{formatPricePerKg(pricePerKg)}</Field>
            <Field label={t.order.available}>{formatKg(stockKg)}</Field>
          </dl>

          <div className="space-y-2">
            <Label htmlFor={`qty-${productId}`}>{t.order.quantity}</Label>
            <Input
              id={`qty-${productId}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={stockKg}
              step={1}
              required
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>

          {asked > 0 && !tooMuch && (
            <dl className="rounded-2xl bg-muted p-4">
              <Field label={t.order.estimate} hint={t.order.estimateHint}>
                <span className="font-display text-xl font-semibold">
                  {formatDZD(asked * pricePerKg)}
                </span>
              </Field>
            </dl>
          )}

          {tooMuch && <Notice tone="warning">{t.order.tooMuch}</Notice>}

          <Button
            type="submit"
            className="h-12 w-full rounded-full"
            disabled={place.isPending || tooMuch || asked <= 0}
          >
            {place.isPending ? t.order.pending : t.order.submit}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
