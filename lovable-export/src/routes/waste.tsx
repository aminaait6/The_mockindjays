import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SiteLayout } from "@/components/site/SiteLayout";
import { PageHeader, WasteCard } from "@/components/site/Cards";
import { wasteListings, wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

const schema = z.object({ q: z.string().optional(), wilaya: z.string().optional(), category: z.string().optional() });
const categories = ["Date palm residues", "Olive waste", "Animal manure", "Fruit & vegetable waste"];

export const Route = createFileRoute("/waste")({
  validateSearch: schema,
  head: () => pageHead("Agricultural Waste Marketplace", "Buy date palm residues, olive pomace, manure and crop residues from Algerian farms."),
  component: WastePage,
});

function WastePage() {
  const { q = "", wilaya, category } = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof schema>>) => void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const list = wasteListings.filter((w) =>
    (!q || `${w.title} ${w.category} ${w.supplier}`.toLowerCase().includes(q.toLowerCase())) &&
    (!wilaya || w.wilaya === wilaya) && (!category || w.category === category));
  return (
    <SiteLayout>
      <PageHeader eyebrow="Marketplace" title="Agricultural waste" text="Source local feedstock for compost and soil amendments. Prices are per ton, collection arranged with the supplier." />
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8 grid gap-3 rounded-[2rem] border border-border bg-card p-3 shadow-soft md:grid-cols-[1fr_200px_220px]">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => set(e.target.value ? { q: e.target.value } : { q: undefined })} placeholder="Search waste…" className="h-11 rounded-full border-0 bg-muted pl-11" />
          </div>
          <Select value={wilaya ?? "all"} onValueChange={(v) => set({ wilaya: v === "all" ? undefined : v })}>
            <SelectTrigger className="h-11 rounded-full border-0 bg-muted" aria-label="Wilaya"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All wilayas</SelectItem>{wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={category ?? "all"} onValueChange={(v) => set({ category: v === "all" ? undefined : v })}>
            <SelectTrigger className="h-11 rounded-full border-0 bg-muted" aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All categories</SelectItem>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <p className="mb-5 text-sm text-muted-foreground">{list.length} listing{list.length === 1 ? "" : "s"} found</p>
        {list.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((w) => <WasteCard key={w.id} w={w} />)}</div>
        ) : <p className="rounded-3xl bg-muted p-10 text-center text-muted-foreground">No listings match these filters.</p>}
      </section>
    </SiteLayout>
  );
}
