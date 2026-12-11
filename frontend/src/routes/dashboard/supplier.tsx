import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Coins, Package, Plus, Scale, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashLayout, Panel, StatCard } from "@/components/dash/DashLayout";
import { formatDZD, offers as initialOffers, wasteListings, wilayas, type WasteListing } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/supplier")({
  head: () => pageHead("Supplier Dashboard", "Manage your agricultural waste listings and offers."),
  component: Supplier,
});

const collection = [
  { id: "C-88", what: "Sheep & cattle manure · 40 t", company: "Hauts-Plateaux Agro", date: "Dec 14", step: 1 },
  { id: "C-81", what: "Palm fronds · 15 t", company: "BioZiban SARL", date: "Dec 3", step: 3 },
];
const cSteps = ["Agreed", "Scheduled", "Collected", "Paid"];

function NewListing({ onAdd }: { onAdd: (w: WasteListing) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="rounded-full"><Plus /> Create New Listing</Button></DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader><DialogTitle>New waste listing</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const base = wasteListings[0];
          if (!base) return;
          onAdd({ ...base, id: `w${Date.now()}`, title: String(fd.get("title") || "New listing"), quantityTons: Number(fd.get("qty") || 0), pricePerTon: Number(fd.get("price") || 0), wilaya: String(fd.get("wilaya") || "Biskra") });
          setOpen(false); toast.success("Listing published");
        }}>
          <div className="space-y-1.5"><Label htmlFor="t">Title</Label><Input id="t" name="title" required className="rounded-full" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="q">Quantity (t)</Label><Input id="q" name="qty" type="number" required className="rounded-full" /></div>
            <div className="space-y-1.5"><Label htmlFor="p">Price / t (DZD)</Label><Input id="p" name="price" type="number" required className="rounded-full" /></div>
          </div>
          <div className="space-y-1.5"><Label>Wilaya</Label>
            <Select name="wilaya" defaultValue="Biskra"><SelectTrigger className="rounded-full"><SelectValue /></SelectTrigger><SelectContent>{wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent></Select>
          </div>
          <p className="text-xs text-muted-foreground">Tip: use <Link to="/ai/waste" className="text-primary underline">AI Waste Intelligence</Link> to pre-fill from a photo.</p>
          <Button type="submit" className="w-full rounded-full">Publish</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Supplier() {
  const [listings, setListings] = useState(wasteListings.slice(0, 4));
  const [offers, setOffers] = useState(initialOffers);
  const decide = (id: string, status: "Accepted" | "Rejected") => {
    setOffers((o) => o.map((x) => (x.id === id ? { ...x, status } as typeof x : x)));
    toast(status === "Accepted" ? "Offer accepted — collection will be scheduled" : "Offer rejected");
  };
  return (
    <DashLayout title="Salam, Ferme Ziban 👋" subtitle="Here's what's happening with your residues this week." actions={<NewListing onAdd={(w) => setListings((l) => [w, ...l])} />}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active listings" value={String(listings.length)} icon={Package} hint="+1 this week" />
        <StatCard label="Quantity published" value={`${listings.reduce((s, l) => s + l.quantityTons, 0)} t`} icon={Scale} />
        <StatCard label="Offers received" value={String(offers.length)} icon={Coins} hint={`${offers.filter((o) => o.status === "Pending").length} pending`} />
        <StatCard label="Revenue (2026)" value={formatDZD(486000)} icon={Truck} hint="+18% vs 2025" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="My waste listings">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground"><tr><th className="pb-3">Listing</th><th>Qty</th><th>Price/t</th><th>Status</th><th /></tr></thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id} className="border-t border-border">
                    <td className="py-3"><p className="font-medium">{l.title}</p><p className="text-xs text-muted-foreground">{l.wilaya}</p></td>
                    <td>{l.quantityTons} t</td><td>{formatDZD(l.pricePerTon)}</td>
                    <td><span className="rounded-full bg-accent/60 px-2.5 py-1 text-xs">{l.status}</span></td>
                    <td className="text-right"><Button size="sm" variant="ghost" onClick={() => { setListings((x) => x.filter((y) => y.id !== l.id)); toast("Listing removed"); }}>Remove</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Offers received">
          <ul className="space-y-3">
            {offers.map((o) => (
              <li key={o.id} className="rounded-2xl bg-muted p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="font-semibold">{o.company}</p><p className="text-xs text-muted-foreground">{o.listing} · {o.quantity} t · {formatDZD(o.price)}/t</p></div>
                  {o.status === "Pending" ? (
                    <div className="flex shrink-0 gap-1">
                      <Button size="icon" className="size-8 rounded-full" onClick={() => decide(o.id, "Accepted")} aria-label="Accept"><Check /></Button>
                      <Button size="icon" variant="outline" className="size-8 rounded-full" onClick={() => decide(o.id, "Rejected")} aria-label="Reject"><X /></Button>
                    </div>
                  ) : <span className={`rounded-full px-2.5 py-1 text-xs ${o.status === "Accepted" ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>{o.status}</span>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Collection tracking">
          <ul className="space-y-5">
            {collection.map((c) => (
              <li key={c.id}>
                <div className="flex justify-between text-sm"><span className="font-medium">{c.what}</span><span className="text-muted-foreground">{c.date}</span></div>
                <p className="text-xs text-muted-foreground">{c.company}</p>
                <div className="mt-3 grid grid-cols-4 gap-1">
                  {cSteps.map((s, i) => <div key={s}><div className={`h-1.5 rounded-full ${i <= c.step ? "bg-secondary" : "bg-muted"}`} /><p className="mt-1 text-[11px] text-muted-foreground">{s}</p></div>)}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent transactions">
          <ul className="divide-y divide-border text-sm">
            {[["Palm fronds · 15 t", "BioZiban SARL", 52500], ["Date waste · 8 t", "BioZiban SARL", 41600], ["Palm fronds · 22 t", "Oasis Compost", 74800]].map(([a, b, c]) => (
              <li key={String(a)} className="flex justify-between py-3"><span><span className="font-medium">{a}</span><br /><span className="text-xs text-muted-foreground">{b}</span></span><span className="font-semibold text-primary">+{formatDZD(Number(c))}</span></li>
            ))}
          </ul>
        </Panel>
      </div>
    </DashLayout>
  );
}
