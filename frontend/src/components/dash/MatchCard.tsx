import { MapPin, Scale, Truck, Clock, Factory } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDZD, type matches } from "@/lib/mock-data";

type Match = (typeof matches)[number];

export function MatchCard({ m }: { m: Match }) {
  const tone = m.score >= 85 ? "bg-secondary text-secondary-foreground" : m.score >= 75 ? "bg-flax text-bistre" : "bg-muted text-golden";
  return (
    <article className="rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-golden">{m.waste}</p>
          <p className="mt-1 truncate font-semibold">{m.supplier} → {m.company}</p>
        </div>
        <span className={`grid size-14 place-items-center rounded-full font-display text-lg font-semibold ${tone}`}>{m.score}</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><MapPin className="size-3.5 text-secondary" />{m.distanceKm} km</span>
        <span className="flex items-center gap-1"><Scale className="size-3.5 text-secondary" />{m.quantity} t offered</span>
        <span className="flex items-center gap-1"><Factory className="size-3.5 text-secondary" />{m.capacity} t/month capacity</span>
        <span className="flex items-center gap-1"><Clock className="size-3.5 text-secondary" />{m.availability}</span>
        <span className="col-span-2 flex items-center gap-1"><Truck className="size-3.5 text-secondary" />Est. logistics {formatDZD(m.logistics)}</span>
      </div>
      <p className="mt-3 rounded-2xl bg-muted p-3 text-sm">{m.reason}</p>
      <Button size="sm" className="mt-4 w-full rounded-full" onClick={() => toast.success(`Introduction sent to ${m.supplier} and ${m.company}`)}>Connect parties</Button>
    </article>
  );
}
