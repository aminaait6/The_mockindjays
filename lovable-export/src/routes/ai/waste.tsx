import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, ImageUp, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ai/waste")({
  head: () => pageHead("AI Waste Intelligence", "Classify agricultural waste from a photo and pre-fill your listing."),
  component: Page,
});

const result = {
  category: "Date palm residues",
  detail: "Dried palm fronds (djerid) and leaflets",
  confidence: 86,
  pathways: ["Composting with animal manure", "Mulch for orchards", "Biochar (requires specialized partner)"],
};

function Page() {
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const onFile = (f: File | undefined) => {
    if (!f) return;
    setPreview(URL.createObjectURL(f));
    setState("loading");
    setTimeout(() => setState("done"), 1400);
  };
  return (
    <DashLayout title="AI Waste Intelligence" subtitle="Upload a photo of your residues to get a suggested category and listing draft.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="1 · Upload a photo">
          <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-secondary/50 bg-muted text-center hover:bg-accent/30">
            {preview ? <img src={preview} alt="Uploaded waste" className="size-full object-cover" /> : (
              <><ImageUp className="size-10 text-secondary" /><span className="mt-3 font-medium">Click to upload or drop an image</span><span className="text-xs text-muted-foreground">JPG or PNG, up to 10 MB</span></>
            )}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        </Panel>
        <Panel title="2 · AI classification">
          {state === "idle" && <p className="text-sm text-muted-foreground">Results appear here after you upload a photo.</p>}
          {state === "loading" && <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Analysing image…</p>}
          {state === "done" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-accent/40 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-golden"><Sparkles className="size-3.5" />Suggested category</p>
                <p className="mt-1 font-display text-2xl font-semibold text-primary">{result.category}</p>
                <p className="text-sm text-muted-foreground">{result.detail}</p>
              </div>
              <div><div className="mb-1 flex justify-between text-sm"><span>Confidence</span><span className="font-semibold">{result.confidence}%</span></div><Progress value={result.confidence} /></div>
              <div><p className="text-sm font-semibold">Potential valorization pathways</p><ul className="mt-2 space-y-1 text-sm text-muted-foreground">{result.pathways.map((p) => <li key={p}>• {p}</li>)}</ul></div>
              <div className="flex gap-3 rounded-2xl border border-golden/40 bg-flax/30 p-3 text-sm">
                <AlertTriangle className="size-5 shrink-0 text-golden" />
                <p>Visual classification only. A photo cannot determine chemical composition, moisture or safety — the buyer or a lab must verify these. Please confirm the category yourself.</p>
              </div>
            </div>
          )}
        </Panel>
      </div>
      {state === "done" && (
        <Panel title="3 · Auto-filled listing draft" className="mt-6">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); toast.success("Listing published (demo)"); }}>
            <div className="space-y-1.5"><Label htmlFor="t">Title</Label><Input id="t" defaultValue="Dried palm fronds (djerid)" className="rounded-full" /></div>
            <div className="space-y-1.5"><Label htmlFor="c">Category</Label><Input id="c" defaultValue={result.category} className="rounded-full" /></div>
            <div className="space-y-1.5"><Label htmlFor="q">Quantity (t) — enter yourself</Label><Input id="q" type="number" required className="rounded-full" /></div>
            <div className="space-y-1.5"><Label htmlFor="p">Price / t (DZD)</Label><Input id="p" type="number" defaultValue={3500} className="rounded-full" /></div>
            <div className="md:col-span-2"><Button type="submit" className="rounded-full">Confirm & publish</Button></div>
          </form>
        </Panel>
      )}
    </DashLayout>
  );
}
