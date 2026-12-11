import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { BadgeCheck, MapPin, Minus, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { FertilizerCard } from "@/components/site/Cards";
import { fertilizers, formatDZD } from "@/lib/mock-data";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/product/$id")({
  loader: ({ params }) => {
    const product = fertilizers.find((f) => f.id === params.id);
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: `${loaderData.product.name} — DZ Circular` }, { name: "description", content: loaderData.product.description }, { property: "og:title", content: loaderData.product.name }, { property: "og:description", content: loaderData.product.description }, { property: "og:type", content: "product" }, { name: "twitter:card", content: "summary_large_image" }]
      : [{ title: "Product — DZ Circular" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <SiteLayout><div className="px-6 pb-24 pt-40 text-center"><h1 className="text-3xl text-primary">Product not found</h1><Link to="/fertilizers" className="mt-4 inline-block text-secondary underline">Back to fertilizers</Link></div></SiteLayout>,
  errorComponent: () => <SiteLayout><div className="px-6 pb-24 pt-40 text-center">This product could not be loaded.</div></SiteLayout>,
  component: ProductPage,
});

function ProductPage() {
  const { product: p } = Route.useLoaderData();
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  return (
    <SiteLayout>
      <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-20 pt-32 md:grid-cols-2">
        <div className="overflow-hidden rounded-[2rem] shadow-soft"><img src={p.image} alt={p.name} className="aspect-square size-full object-cover" /></div>
        <div>
          <Link to="/fertilizers" className="text-sm text-muted-foreground hover:text-primary">← Fertilizer marketplace</Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-golden">{p.type}</p>
          <h1 className="mt-2 text-4xl font-semibold text-primary md:text-5xl">{p.name}</h1>
          <p className="mt-3 flex items-center gap-1 text-muted-foreground"><MapPin className="size-4" />{p.producer} · {p.wilaya}</p>
          <p className="mt-6 text-foreground/80">{p.description}</p>
          <div className="mt-6 rounded-3xl bg-muted p-5">
            <p className="text-sm font-semibold">Composition</p>
            <p className="mt-1 text-sm text-muted-foreground">{p.composition}</p>
            <p className={`mt-3 flex items-center gap-2 text-sm font-medium ${p.verified ? "text-secondary" : "text-golden"}`}>
              {p.verified ? <><BadgeCheck className="size-4" /> Lab report verified by DZ Circular</> : <><ShieldAlert className="size-4" /> Verification pending — lab report under review</>}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">{p.crops.map((c) => <span key={c} className="rounded-full bg-accent/60 px-3 py-1 text-xs font-medium">{c}</span>)}</div>
          <p className="mt-6 font-display text-3xl font-semibold text-primary">{formatDZD(p.price)} <span className="font-sans text-sm font-normal text-muted-foreground">/ {p.unit} · {p.stock} in stock</span></p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-border">
              <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease"><Minus /></Button>
              <span className="w-8 text-center font-semibold">{qty}</span>
              <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setQty(qty + 1)} aria-label="Increase"><Plus /></Button>
            </div>
            <Button size="lg" className="rounded-full px-8" onClick={() => { add(p.id, qty); toast.success(`${qty} × ${p.name} added to cart`); }}>Add to cart</Button>
            <Button size="lg" variant="outline" className="rounded-full" asChild><Link to="/cart">View cart</Link></Button>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="mb-6 text-2xl font-semibold text-primary">Other local fertilizers</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{fertilizers.filter((f) => f.id !== p.id).map((f) => <FertilizerCard key={f.id} f={f} />)}</div>
      </section>
    </SiteLayout>
  );
}
