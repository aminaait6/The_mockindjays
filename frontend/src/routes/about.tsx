import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { PageHeader } from "@/components/site/Cards";
import { images } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => pageHead("About Us", "DZ Circular is an Algerian agritech startup building circular agriculture."),
  component: Page,
});

const values = [
  { t: "Local first", d: "Residues from one wilaya become fertilizer for the next field — fewer imports, shorter routes." },
  { t: "Honest data", d: "We show lab-declared composition and flag anything not yet verified." },
  { t: "Fair value", d: "Farmers earn from residues that used to be burned or dumped." },
];

function Page() {
  return (
    <SiteLayout>
      <PageHeader eyebrow="About us" title="Growing Algeria's circular agriculture" text="DZ Circular is an Algerian agritech startup that turns agricultural waste into new value for farmers, industries and soils." />
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-2">
        <img src={images.olive} alt="Olive residues" loading="lazy" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-soft" />
        <div>
          <h2 className="text-3xl font-semibold text-primary">Our mission</h2>
          <p className="mt-4 text-muted-foreground">Every year, Algerian farms produce large volumes of date palm residues, olive pomace and manure. Much of it is wasted. We connect the people who have these resources with those who can transform them — and with the farmers who need healthier soils.</p>
          <div className="mt-8 grid gap-4">
            {values.map((v) => <div key={v.t} className="rounded-2xl bg-muted p-4"><p className="font-semibold">{v.t}</p><p className="text-sm text-muted-foreground">{v.d}</p></div>)}
          </div>
          <Button asChild className="mt-8 rounded-full"><Link to="/register">Join DZ Circular</Link></Button>
        </div>
      </section>
    </SiteLayout>
  );
}
