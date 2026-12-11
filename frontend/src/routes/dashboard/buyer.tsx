import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bot, Package, ShoppingBag, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashLayout, Panel, StatCard } from "@/components/dash/DashLayout";
import { FertilizerCard } from "@/components/site/Cards";
import { crops, fertilizers, formatDZD, orders } from "@/lib/mock-data";
import { useCart } from "@/lib/cart";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/buyer")({
  head: () => pageHead("Buyer Dashboard", "Find, compare and order local fertilizers."),
  component: Buyer,
});

function Buyer() {
  const [crop, setCrop] = useState("Date palm");
  const [compare, setCompare] = useState<string[]>(["f1", "f2"]);
  const { count } = useCart();
  const list = fertilizers.filter((f) => f.crops.includes(crop));
  const cmp = fertilizers.filter((f) => compare.includes(f.id));
  const toggle = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3)));
  return (
    <DashLayout title="Welcome, Si Ahmed 🌱" subtitle="Date palm & vegetable farm · Biskra" actions={<Button asChild className="rounded-full"><Link to="/cart"><ShoppingBag /> Cart ({count})</Link></Button>}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders this year" value={String(orders.length)} icon={Package} />
        <StatCard label="Spent (2026)" value={formatDZD(orders.reduce((s, o) => s + o.total, 0))} icon={ShoppingBag} />
        <StatCard label="My crops" value="3" icon={Sprout} hint="Date palm · Vegetables · Cereals" />
        <StatCard label="Advisor sessions" value="5" icon={Bot} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel title="Fertilizer marketplace" action={
          <Select value={crop} onValueChange={setCrop}><SelectTrigger className="w-44 rounded-full" aria-label="Crop"><SelectValue /></SelectTrigger><SelectContent>{crops.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        }>
          {list.length ? <div className="grid gap-4 md:grid-cols-2">{list.map((f) => <FertilizerCard key={f.id} f={f} />)}</div> : <p className="text-sm text-muted-foreground">No products listed for {crop} yet.</p>}
        </Panel>
        <div className="space-y-6">
          <section className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-soft">
            <Bot className="size-6 text-flax" />
            <h2 className="mt-3 text-xl font-semibold">AI Fertilizer Advisor</h2>
            <p className="mt-2 text-sm text-primary-foreground/80">For {crop}, growers in your area often choose {list[0]?.name ?? "a verified organic compost"}. Get a tailored, illustrative suggestion.</p>
            <Button asChild className="mt-4 rounded-full bg-flax text-bistre hover:bg-flax/90"><Link to="/ai/advisor">Ask the advisor</Link></Button>
          </section>
          <Panel title="Order tracking">
            <ul className="space-y-3 text-sm">
              {orders.map((o) => (
                <li key={o.id}><Link to="/orders/$id" params={{ id: o.id }} className="flex justify-between rounded-2xl bg-muted p-3 hover:bg-accent/50"><span><span className="font-medium">{o.id}</span><br /><span className="text-xs text-muted-foreground">{o.product}</span></span><span className="text-xs text-secondary">{o.status}</span></Link></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <Panel title="Compare products" className="mt-6">
        <div className="mb-4 flex flex-wrap gap-4">
          {fertilizers.map((f) => <label key={f.id} className="flex items-center gap-2 text-sm"><Checkbox checked={compare.includes(f.id)} onCheckedChange={() => toggle(f.id)} />{f.name}</label>)}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {(["type", "composition", "producer", "wilaya", "price", "verified"] as const).map((k) => (
                <tr key={k} className="border-t border-border">
                  <th className="w-32 py-3 text-left font-medium capitalize text-muted-foreground">{k}</th>
                  {cmp.map((f) => <td key={f.id} className="py-3 pr-4">{k === "price" ? formatDZD(f.price) : k === "verified" ? (f.verified ? "✓ Verified" : "Pending") : f[k]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Purchase history" className="mt-6">
        <ul className="divide-y divide-border text-sm">{orders.map((o) => <li key={o.id} className="flex justify-between py-3"><span>{o.date} · {o.product} × {o.qty}</span><span className="font-semibold">{formatDZD(o.total)}</span></li>)}</ul>
      </Panel>
    </DashLayout>
  );
}
