import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SiteLayout } from "@/components/site/SiteLayout";
import { FertilizerCard, PageHeader } from "@/components/site/Cards";
import { crops, fertilizers, wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

const schema = z.object({ q: z.string().optional(), wilaya: z.string().optional(), crop: z.string().optional(), verified: z.boolean().optional() });

export const Route = createFileRoute("/fertilizers")({
  validateSearch: schema,
  head: () => pageHead("Fertilizer Marketplace", "Locally produced compost and soil amendments from Algerian agricultural residues."),
  component: FertPage,
});

function FertPage() {
  const { q = "", wilaya, crop, verified } = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof schema>>) => void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const list = fertilizers.filter((f) =>
    (!q || `${f.name} ${f.type} ${f.producer}`.toLowerCase().includes(q.toLowerCase())) &&
    (!wilaya || f.wilaya === wilaya) && (!crop || f.crops.includes(crop)) && (!verified || f.verified));
  return (
    <SiteLayout>
      <PageHeader eyebrow="Marketplace" title="Local fertilizers" text="Compost, vermicompost and soil amendments made in Algeria. Composition values are declared by producers from lab reports." />
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-8 grid gap-3 rounded-[2rem] border border-border bg-card p-3 shadow-soft md:grid-cols-[1fr_180px_180px_auto] md:items-center">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => set(e.target.value ? { q: e.target.value } : { q: undefined })} placeholder="Search fertilizers…" className="h-11 rounded-full border-0 bg-muted pl-11" />
          </div>
          <Select value={wilaya ?? "all"} onValueChange={(v) => set({ wilaya: v === "all" ? undefined : v })}>
            <SelectTrigger className="h-11 rounded-full border-0 bg-muted" aria-label="Wilaya"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All wilayas</SelectItem>{wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={crop ?? "all"} onValueChange={(v) => set({ crop: v === "all" ? undefined : v })}>
            <SelectTrigger className="h-11 rounded-full border-0 bg-muted" aria-label="Crop"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All crops</SelectItem>{crops.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
          <label className="flex items-center gap-2 px-3 text-sm"><Switch checked={!!verified} onCheckedChange={(c) => set({ verified: c || undefined })} /> Verified only</label>
        </div>
        {list.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{list.map((f) => <FertilizerCard key={f.id} f={f} />)}</div>
        ) : <p className="rounded-3xl bg-muted p-10 text-center text-muted-foreground">No fertilizers match these filters.</p>}
      </section>
    </SiteLayout>
  );
}
