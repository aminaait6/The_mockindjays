import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { BadgeCheck, Info, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { crops, fertilizers, formatDZD, wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ai/advisor")({
  head: () => pageHead("AI Fertilizer Advisor", "Illustrative fertilizer suggestions for your crop, wilaya and soil."),
  component: Page,
});

const soils = ["Sandy", "Loamy", "Clay", "Calcareous", "Saline", "Don't know"];
const stages = ["Pre-planting", "Vegetative growth", "Flowering", "Fruit development", "Post-harvest"];

function Field({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="space-y-1.5"><Label>{label}</Label>
      <Select value={value} onValueChange={onChange}><SelectTrigger className="rounded-full" aria-label={label}><SelectValue /></SelectTrigger><SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
    </div>
  );
}

function Page() {
  const [crop, setCrop] = useState("Date palm");
  const [wilaya, setWilaya] = useState("Biskra");
  const [soil, setSoil] = useState("Sandy");
  const [stage, setStage] = useState("Post-harvest");
  const [done, setDone] = useState(false);
  const recs = fertilizers.filter((f) => f.crops.includes(crop)).sort((a, b) => Number(b.wilaya === wilaya) - Number(a.wilaya === wilaya)).slice(0, 3);
  return (
    <DashLayout title="AI Fertilizer Advisor" subtitle="Tell us about your field to see illustrative product suggestions.">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Panel title="Your field">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
            <Field label="Crop type" value={crop} onChange={setCrop} options={crops} />
            <Field label="Wilaya" value={wilaya} onChange={setWilaya} options={wilayas} />
            <Field label="Soil type" value={soil} onChange={setSoil} options={soils} />
            <Field label="Growth stage" value={stage} onChange={setStage} options={stages} />
            <div className="space-y-1.5"><Label htmlFor="lab">Soil test results (optional)</Label><Textarea id="lab" placeholder="e.g. pH 8.1, organic matter 0.9%…" className="rounded-2xl" /></div>
            <Button type="submit" className="w-full rounded-full"><Sparkles /> Get suggestions</Button>
          </form>
        </Panel>
        <div className="space-y-4">
          <div className="flex gap-3 rounded-3xl border border-golden/40 bg-flax/30 p-4 text-sm">
            <Info className="size-5 shrink-0 text-golden" />
            <p>Illustrative demo recommendations. They are not an agronomic prescription — confirm doses with a soil test and a local agronomist.</p>
          </div>
          {!done ? <Panel title="Recommendations"><p className="text-sm text-muted-foreground">Fill in your field details and press "Get suggestions".</p></Panel> :
            recs.length === 0 ? <Panel title="Recommendations"><p className="text-sm text-muted-foreground">No listed product matches {crop} yet.</p></Panel> :
            recs.map((f, i) => (
              <article key={f.id} className="grid gap-5 rounded-3xl border border-border bg-card p-5 shadow-soft sm:grid-cols-[140px_minmax(0,1fr)]">
                <img src={f.image} alt="" className="aspect-square w-full rounded-2xl object-cover" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-golden">#{i + 1} · {f.type}</p>
                  <h3 className="mt-1 text-xl font-semibold">{f.name}</h3>
                  <p className="text-sm text-muted-foreground">{f.composition}</p>
                  <p className={`mt-1 flex items-center gap-1 text-xs ${f.verified ? "text-secondary" : "text-golden"}`}>{f.verified ? <><BadgeCheck className="size-3.5" />Quality verified</> : "Verification pending"}</p>
                  <p className="mt-3 rounded-2xl bg-muted p-3 text-sm">Why: listed for {crop}{f.wilaya === wilaya ? `, produced in ${wilaya} (short delivery)` : ""}; organic matter supports {soil.toLowerCase()} soils at the {stage.toLowerCase()} stage.</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="font-semibold text-primary">{formatDZD(f.price)} / {f.unit} · {f.stock} in stock</span><Button asChild size="sm" className="rounded-full"><Link to="/product/$id" params={{ id: f.id }}>View product</Link></Button></div>
                </div>
              </article>
            ))}
        </div>
      </div>
    </DashLayout>
  );
}
