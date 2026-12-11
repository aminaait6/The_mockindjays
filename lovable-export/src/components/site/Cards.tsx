import { Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, MapPin, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDZD, type Fertilizer, type WasteListing } from "@/lib/mock-data";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";

export function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <span className="inline-block rounded-full bg-accent/70 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-golden">{eyebrow}</span>
      <h2 className="mt-4 text-3xl font-semibold text-primary md:text-5xl">{title}</h2>
      {text && <p className="mt-4 text-muted-foreground">{text}</p>}
    </div>
  );
}

export function DemoNote({ children = "Demo data — illustrative only" }: { children?: string }) {
  return <span className="inline-flex items-center rounded-full border border-golden/40 bg-accent/40 px-3 py-1 text-xs font-medium text-golden">{children}</span>;
}

export function WasteCard({ w }: { w: WasteListing }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition-transform hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={w.image} alt={w.title} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-card/90 px-3 py-1 text-xs font-semibold text-golden">{w.category}</span>
        {w.status !== "Available" && <span className="absolute right-3 top-3 rounded-full bg-bistre/80 px-3 py-1 text-xs text-primary-foreground">{w.status}</span>}
      </div>
      <div className="space-y-3 p-5">
        <h3 className="font-display text-lg font-semibold text-foreground">{w.title}</h3>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><MapPin className="size-4 text-secondary" />{w.wilaya}</span>
          <span className="flex items-center gap-1"><Scale className="size-4 text-secondary" />{w.quantityTons} t</span>
          <span className="flex items-center gap-1"><Clock className="size-4 text-secondary" />{w.available}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <p className="font-semibold text-primary">{formatDZD(w.pricePerTon)}<span className="text-xs font-normal text-muted-foreground"> / ton</span></p>
          <Button size="sm" className="rounded-full" onClick={() => toast.success(`Purchase offer sent to ${w.supplier}`)}>Make offer</Button>
        </div>
      </div>
    </article>
  );
}

export function FertilizerCard({ f }: { f: Fertilizer }) {
  const { add } = useCart();
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition-transform hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-cream">
        <img src={f.image} alt={f.name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className={`absolute left-3 top-3 flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${f.verified ? "bg-secondary text-secondary-foreground" : "bg-card/90 text-golden"}`}>
          {f.verified ? <><BadgeCheck className="size-3.5" /> Quality verified</> : "Verification pending"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-golden">{f.type}</p>
        <h3 className="font-display text-lg font-semibold">{f.name}</h3>
        <p className="text-sm text-muted-foreground">{f.composition}</p>
        <p className="text-xs text-muted-foreground">{f.producer} · {f.wilaya}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <p className="font-semibold text-primary">{formatDZD(f.price)}<span className="text-xs font-normal text-muted-foreground"> / {f.unit}</span></p>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="rounded-full" asChild><Link to="/product/$id" params={{ id: f.id }}>View Details</Link></Button>
            <Button size="sm" className="rounded-full" onClick={() => { add(f.id); toast.success(`${f.name} added to cart`); }}>Add</Button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PageHeader({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <section className="bg-flax-gradient px-6 pb-14 pt-36">
      <div className="mx-auto max-w-6xl">
        <span className="text-xs font-semibold uppercase tracking-widest text-golden">{eyebrow}</span>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold text-primary md:text-6xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">{text}</p>
      </div>
    </section>
  );
}
