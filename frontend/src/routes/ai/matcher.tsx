import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { MatchCard } from "@/components/dash/MatchCard";
import { matches } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ai/matcher")({
  head: () => pageHead("AI Circular Matcher", "Match agricultural waste suppliers with transformation companies."),
  component: Page,
});

const factors = ["Waste compatibility", "Quantity", "Geographic distance", "Availability", "Processing capacity", "Estimated logistics cost"];

function Page() {
  const [maxKm, setMaxKm] = useState(250);
  const [minScore, setMinScore] = useState(60);
  const list = matches.filter((m) => m.distanceKm <= maxKm && m.score >= minScore).sort((a, b) => b.score - a.score);
  return (
    <DashLayout title="AI Circular Matcher" subtitle="Recommended connections between waste supply, processing capacity and material demand.">
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-6">
          <Panel title="Filters">
            <div className="space-y-6 text-sm">
              <div><div className="mb-2 flex justify-between"><span>Max distance</span><span className="font-semibold">{maxKm} km</span></div><Slider value={[maxKm]} min={10} max={400} step={10} onValueChange={(v) => setMaxKm(v[0] ?? maxKm)} /></div>
              <div><div className="mb-2 flex justify-between"><span>Min match score</span><span className="font-semibold">{minScore}</span></div><Slider value={[minScore]} min={0} max={100} onValueChange={(v) => setMinScore(v[0] ?? minScore)} /></div>
            </div>
          </Panel>
          <Panel title="How scores work">
            <ul className="space-y-2 text-sm text-muted-foreground">{factors.map((f) => <li key={f}>• {f}</li>)}</ul>
            <p className="mt-3 text-xs text-muted-foreground">Scores are illustrative demo values.</p>
          </Panel>
        </div>
        <div>
          <p className="mb-4 text-sm text-muted-foreground">{list.length} recommendations</p>
          <div className="grid gap-4 md:grid-cols-2">{list.map((m) => <MatchCard key={m.id} m={m} />)}</div>
        </div>
      </div>
    </DashLayout>
  );
}
