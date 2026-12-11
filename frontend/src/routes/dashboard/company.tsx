import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Boxes, Factory, Leaf, Plus, Recycle, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashLayout, Panel, StatCard } from "@/components/dash/DashLayout";
import { FlowChart } from "@/components/dash/Charts";
import { MatchCard } from "@/components/dash/MatchCard";
import { batches, fertilizers, formatDZD, inventory, matches, wasteListings, wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/company")({
  head: () => pageHead("Company Dashboard", "Source agricultural waste, manage production and publish fertilizers."),
  component: Company,
});

function PublishDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="rounded-full"><Plus /> Publish fertilizer</Button></DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader><DialogTitle>Publish a fertilizer product</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setOpen(false); toast.success("Product submitted for quality verification"); }}>
          <div className="space-y-1.5"><Label htmlFor="n">Product name</Label><Input id="n" required className="rounded-full" /></div>
          <div className="space-y-1.5"><Label htmlFor="c">Lab-declared composition</Label><Input id="c" placeholder="N · P · K · organic matter (from lab report)" required className="rounded-full" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="pr">Price (DZD)</Label><Input id="pr" type="number" required className="rounded-full" /></div>
            <div className="space-y-1.5"><Label htmlFor="st">Stock (bags)</Label><Input id="st" type="number" required className="rounded-full" /></div>
          </div>
          <p className="text-xs text-muted-foreground">Products show "Verification pending" until a lab report is reviewed.</p>
          <Button type="submit" className="w-full rounded-full">Submit</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Company() {
  const [q, setQ] = useState("");
  const [wilaya, setWilaya] = useState("all");
  const list = wasteListings.filter((w) => (!q || w.title.toLowerCase().includes(q.toLowerCase()) || w.category.toLowerCase().includes(q.toLowerCase())) && (wilaya === "all" || w.wilaya === wilaya));
  return (
    <DashLayout title="BioZiban SARL" subtitle="Business overview · Biskra transformation unit" actions={<><Button variant="outline" className="rounded-full" asChild><Link to="/production">Production</Link></Button><PublishDialog /></>}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Raw material in stock" value={`${inventory.reduce((s, i) => s + i.tons, 0)} t`} icon={Recycle} />
        <StatCard label="Active batches" value={String(batches.length)} icon={Factory} />
        <StatCard label="Fertilizer produced (Dec)" value="152 t" icon={Leaf} hint="+9% vs Nov" />
        <StatCard label="Sales (2026)" value={formatDZD(3_840_000)} icon={Boxes} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Waste collected vs fertilizer produced"><FlowChart /></Panel>
        <Panel title="Raw material inventory">
          <ul className="space-y-4">
            {inventory.map((i) => (
              <li key={i.material}><div className="mb-1.5 flex justify-between text-sm"><span>{i.material}</span><span className="text-muted-foreground">{i.tons} / {i.capacity} t</span></div><Progress value={(i.tons / i.capacity) * 100} /></li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="AI circular matching recommendations" className="mt-6" action={<Button variant="ghost" size="sm" asChild><Link to="/ai/matcher">Open matcher →</Link></Button>}>
        <div className="grid gap-4 md:grid-cols-2">{matches.filter((m) => m.company === "BioZiban SARL").map((m) => <MatchCard key={m.id} m={m} />)}</div>
      </Panel>
      <Panel title="Available agricultural waste" className="mt-6">
        <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px]">
          <div className="relative"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search feedstock…" className="rounded-full bg-muted pl-11" /></div>
          <Select value={wilaya} onValueChange={setWilaya}><SelectTrigger className="rounded-full bg-muted" aria-label="Wilaya"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All wilayas</SelectItem>{wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground"><tr><th className="pb-3">Waste</th><th>Wilaya</th><th>Qty</th><th>Price/t</th><th /></tr></thead>
            <tbody>{list.map((w) => (
              <tr key={w.id} className="border-t border-border">
                <td className="py-3"><p className="font-medium">{w.title}</p><p className="text-xs text-golden">{w.category}</p></td><td>{w.wilaya}</td><td>{w.quantityTons} t</td><td>{formatDZD(w.pricePerTon)}</td>
                <td className="text-right"><Button size="sm" className="rounded-full" onClick={() => toast.success(`Purchase offer sent to ${w.supplier}`)}>Make offer</Button></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Purchase offers">
          <ul className="divide-y divide-border text-sm">
            {[["Palm fronds · 20 t", "Ferme Ziban", "Pending"], ["Date waste · 18 t", "Oasis Souf", "Accepted"], ["Manure · 30 t", "Élevage Ouled Naïl", "Countered"]].map(([a, b, c]) => (
              <li key={a} className="flex items-center justify-between py-3"><span><span className="font-medium">{a}</span><br /><span className="text-xs text-muted-foreground">{b}</span></span><span className="rounded-full bg-accent/60 px-2.5 py-1 text-xs">{c}</span></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Product stock">
          <ul className="divide-y divide-border text-sm">
            {fertilizers.slice(0, 3).map((f) => (
              <li key={f.id} className="flex items-center justify-between py-3"><span className="font-medium">{f.name}</span><span className={f.stock < 300 ? "text-golden" : "text-secondary"}>{f.stock} bags</span></li>
            ))}
          </ul>
        </Panel>
      </div>
    </DashLayout>
  );
}
