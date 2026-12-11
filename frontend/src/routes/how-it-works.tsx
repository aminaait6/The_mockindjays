import { createFileRoute, Link } from "@tanstack/react-router";
import { Factory, Sprout, Wheat, ArrowRight, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { PageHeader } from "@/components/site/Cards";
import { images } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/how-it-works")({
  head: () => pageHead("How It Works", "How DZ Circular connects waste suppliers, transformation companies and fertilizer buyers."),
  component: Page,
});

const rows = [
  { icon: Wheat, who: "Agricultural waste supplier", title: "List your residues in minutes", text: "Snap a photo, let AI Waste Intelligence suggest a category, confirm the quantity and price, and receive offers from nearby companies.", img: images.palm, cta: { to: "/dashboard/supplier" as const, label: "Supplier dashboard" } },
  { icon: Factory, who: "Transformation company", title: "Source feedstock close to you", text: "The Circular Matcher ranks suppliers by compatibility, quantity, distance and your processing capacity. Track batches and publish finished products.", img: images.manure, cta: { to: "/dashboard/company" as const, label: "Company dashboard" } },
  { icon: Sprout, who: "Fertilizer buyer", title: "Buy local, verified fertilizers", text: "Compare products by crop, wilaya and declared composition, get illustrative guidance from the Fertilizer Advisor, and track your orders.", img: images.farmer, cta: { to: "/dashboard/buyer" as const, label: "Buyer dashboard" } },
];

function Page() {
  return (
    <SiteLayout>
      <PageHeader eyebrow="How it works" title="From residue to fertile soil" text="A circular marketplace designed for Algerian agriculture: oases, olive regions, steppes and the Mitidja plain." />
      <section className="mx-auto max-w-6xl space-y-16 px-6 py-20">
        {rows.map((r, i) => (
          <div key={r.title} className={`grid items-center gap-10 md:grid-cols-2 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
            <img src={r.img} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-soft" />
            <div>
              <span className="flex items-center gap-2 text-sm font-semibold text-golden"><r.icon className="size-4" />{r.who}</span>
              <h2 className="mt-3 text-3xl font-semibold text-primary md:text-4xl">{r.title}</h2>
              <p className="mt-4 text-muted-foreground">{r.text}</p>
              <Button asChild className="mt-6 rounded-full"><Link to={r.cta.to}>{r.cta.label} <ArrowRight /></Link></Button>
            </div>
          </div>
        ))}
        <div className="rounded-[2rem] bg-accent/50 p-8 text-center">
          <Bot className="mx-auto size-8 text-primary" />
          <h3 className="mt-3 text-2xl font-semibold text-primary">AI that assists, people who decide</h3>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">Our AI tools suggest categories, matches and products. They never replace lab analysis — composition, moisture and safety always come from verified test reports.</p>
        </div>
      </section>
    </SiteLayout>
  );
}
