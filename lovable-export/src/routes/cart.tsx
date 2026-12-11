import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useCart } from "@/lib/cart";
import { formatDZD } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/cart")({
  head: () => pageHead("Your cart", "Review your fertilizer order."),
  component: CartPage,
});

function CartPage() {
  const { lines, remove, setQty, total, clear } = useCart();
  const navigate = useNavigate();
  const delivery = lines.length ? 3500 : 0;
  return (
    <SiteLayout>
      <section className="mx-auto max-w-5xl px-6 pb-24 pt-32">
        <h1 className="text-4xl font-semibold text-primary">Shopping cart</h1>
        {lines.length === 0 ? (
          <div className="mt-8 rounded-3xl bg-muted p-12 text-center">
            <p className="text-muted-foreground">Your cart is empty.</p>
            <Button asChild className="mt-4 rounded-full"><Link to="/fertilizers">Browse fertilizers</Link></Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-[1fr_320px]">
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.product.id} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-border bg-card p-4">
                  <img src={l.product.image} alt="" className="size-16 rounded-2xl object-cover" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{l.product.name}</p>
                    <p className="text-sm text-muted-foreground">{formatDZD(l.product.price)} / {l.product.unit}</p>
                    <input type="number" min={1} value={l.qty} onChange={(e) => setQty(l.product.id, Number(e.target.value))} className="mt-2 w-20 rounded-full border border-border px-3 py-1 text-sm" aria-label="Quantity" />
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => remove(l.product.id)} aria-label="Remove"><Trash2 /></Button>
                </li>
              ))}
            </ul>
            <aside className="h-fit rounded-3xl bg-flax-gradient p-6 shadow-soft">
              <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatDZD(total)}</span></div>
              <div className="mt-2 flex justify-between text-sm"><span>Delivery</span><span>{formatDZD(delivery)}</span></div>
              <div className="mt-4 flex justify-between border-t border-border pt-4 font-semibold"><span>Total</span><span className="text-primary">{formatDZD(total + delivery)}</span></div>
              <Button className="mt-6 w-full rounded-full" onClick={() => { clear(); toast.success("Demo order placed"); void navigate({ to: "/orders/$id", params: { id: "DZC-1042" } }); }}>Place order</Button>
              <p className="mt-3 text-center text-xs text-muted-foreground">Demo checkout — no payment is taken.</p>
            </aside>
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
