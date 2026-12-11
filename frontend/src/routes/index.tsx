import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Factory, Recycle, Search, Sprout, Tractor, Users, Wheat, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SiteLayout } from "@/components/site/SiteLayout";
import { DemoNote, FertilizerCard, SectionTitle, WasteCard } from "@/components/site/Cards";
import { fertilizers, images, wasteListings, wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("Turning Agricultural Waste Into New Opportunities", "Connecting Algerian farmers and industries to build a smarter, greener and more circular agricultural future."),
  component: Index,
});

const steps = [
  { icon: Wheat, title: "Farmers Sell Agricultural Waste", text: "Date palm fronds, olive pomace, manure and crop residues get a fair price instead of being burned or dumped.", img: images.palm },
  { icon: Factory, title: "Companies Transform Resources", text: "Transformation companies source feedstock nearby and turn it into compost and soil amendments.", img: images.manure },
  { icon: Sprout, title: "Farmers Buy Local Fertilizers", text: "Growers buy quality-checked, locally produced fertilizers — closing the loop on the farm.", img: images.farmer },
];

const impact = [
  { icon: Recycle, value: "12,400 t", label: "Agricultural waste valorized" },
  { icon: Leaf, value: "7,800 t", label: "Local fertilizer produced" },
  { icon: Users, value: "2,350", label: "Farmers connected" },
  { icon: Tractor, value: "31", label: "Wilayas covered" },
];

function SearchBar() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"waste" | "fertilizers">("waste");
  const [q, setQ] = useState("");
  const [wilaya, setWilaya] = useState("all");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const search = { ...(q ? { q } : {}), ...(wilaya !== "all" ? { wilaya } : {}) };
    if (mode === "waste") void navigate({ to: "/waste", search });
    else void navigate({ to: "/fertilizers", search });
  };
  return (
    <form onSubmit={submit} className="relative z-10 mx-auto -mt-14 max-w-5xl rounded-[2rem] border border-border bg-card p-3 shadow-float">
      <div className="mb-2 flex gap-1 px-2 pt-1">
        {(["waste", "fertilizers"] as const).map((m) => (
          <button type="button" key={m} onClick={() => setMode(m)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"}`}>
            {m === "waste" ? "Agricultural waste" : "Fertilizers"}
          </button>
        ))}
      </div>
      <div className="grid gap-2 md:grid-cols-[1fr_220px_auto]">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === "waste" ? "Search agricultural waste: palm, olive, manure…" : "Search fertilizers: compost, vermicompost…"} className="h-12 rounded-full border-0 bg-muted pl-11" />
        </div>
        <Select value={wilaya} onValueChange={setWilaya}>
          <SelectTrigger className="h-12 rounded-full border-0 bg-muted px-5" aria-label="Select Wilaya"><SelectValue placeholder="Select Wilaya" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All wilayas</SelectItem>
            {wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="submit" className="h-12 rounded-full px-8"><Search className="size-4" /> Search</Button>
      </div>
    </form>
  );
}

function Index() {
  return (
    <SiteLayout>
      <section className="px-3 pt-3">
        <div className="relative overflow-hidden rounded-[2.5rem]">
          <img src={images.hero} alt="Date palm oasis in Algeria at golden hour" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-hero-overlay" />
          <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-end px-6 pb-28 pt-36">
            <span className="w-fit rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-flax backdrop-blur-sm">Algerian circular agritech</span>
            <h1 className="mt-6 max-w-4xl text-5xl font-semibold leading-[1.02] text-primary-foreground md:text-7xl">
              Turning Agricultural Waste Into New Opportunities
            </h1>
            <p className="mt-6 max-w-xl text-lg text-primary-foreground/85">
              Connecting Algerian farmers and industries to build a smarter, greener and more circular agricultural future.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-full bg-flax px-7 text-bistre hover:bg-flax/90"><Link to="/waste">Explore the Marketplace <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-primary-foreground/40 bg-transparent px-7 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/register">Join DZ Circular</Link></Button>
            </div>
          </div>
        </div>
      </section>
      <div className="px-4"><SearchBar /></div>

      <section className="px-6 py-24">
        <SectionTitle eyebrow="How it works" title="One loop, three actors" text="DZ Circular links every step of the agricultural cycle — from residue to fertile soil." />
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <article key={s.title} className="overflow-hidden rounded-3xl bg-card shadow-soft">
              <div className="relative aspect-[5/4]">
                <img src={s.img} alt="" loading="lazy" className="size-full object-cover" />
                <span className="absolute left-4 top-4 grid size-10 place-items-center rounded-full bg-card font-display font-semibold text-primary">0{i + 1}</span>
              </div>
              <div className="p-6">
                <s.icon className="size-6 text-secondary" />
                <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-flax-gradient px-6 py-24">
        <SectionTitle eyebrow="Marketplace" title="Featured agricultural waste" text="Fresh listings from farms across Algeria's oases, olive regions and steppes." />
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {wasteListings.slice(0, 4).map((w) => <WasteCard key={w.id} w={w} />)}
        </div>
        <div className="mt-10 text-center"><Button asChild variant="outline" className="rounded-full px-6"><Link to="/waste">See all listings <ArrowRight /></Link></Button></div>
      </section>

      <section className="px-6 py-24">
        <SectionTitle eyebrow="Made in Algeria" title="Featured local fertilizers" text="Compost and soil amendments produced from local residues, with declared lab composition." />
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {fertilizers.map((f) => <FertilizerCard key={f.id} f={f} />)}
        </div>
      </section>

      <section className="px-4 pb-24">
        <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-primary px-6 py-16 text-primary-foreground md:px-14">
          <div className="grid gap-4 md:flex md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold md:text-5xl">Our sustainability impact</h2>
              <p className="mt-3 max-w-lg text-primary-foreground/75">What a fully running circular network could look like.</p>
            </div>
            <span className="w-fit rounded-full bg-flax px-3 py-1 text-xs font-semibold text-bistre">Demo statistics · sample data</span>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {impact.map((s) => (
              <div key={s.label} className="rounded-3xl bg-primary-foreground/10 p-6">
                <s.icon className="size-6 text-flax" />
                <p className="mt-4 font-display text-4xl font-semibold">{s.value}</p>
                <p className="mt-1 text-sm text-primary-foreground/75">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem]">
          <img src={images.farmer} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-hero-overlay" />
          <div className="relative px-6 py-24 text-center">
            <DemoNote>Join the pilot</DemoNote>
            <h2 className="mx-auto mt-5 max-w-3xl text-4xl font-semibold text-primary-foreground md:text-6xl">Let's Build a More Circular Agriculture Together</h2>
            <Button asChild size="lg" className="mt-8 h-12 rounded-full bg-flax px-8 text-bistre hover:bg-flax/90"><Link to="/register">Join DZ Circular</Link></Button>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
