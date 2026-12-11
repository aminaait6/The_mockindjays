import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/Cards";
import { SiteLayout } from "@/components/site/SiteLayout";
import { images } from "@/lib/images";
import { pageHead } from "@/lib/seo";
import { about, site } from "@/lib/texts";

export const Route = createFileRoute("/about")({
  head: () => pageHead(about.title, about.text),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <PageHeader eyebrow={about.eyebrow} title={about.title} text={about.text} />
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-2">
        <img
          src={images.olive}
          alt=""
          loading="lazy"
          className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-soft"
        />
        <div>
          <h2 className="font-display text-3xl font-semibold text-primary">{about.missionTitle}</h2>
          <p className="mt-4 text-muted-foreground">{about.mission}</p>
          <div className="mt-8 grid gap-4">
            {about.values.map((value) => (
              <div key={value.title} className="rounded-2xl bg-muted p-4">
                <p className="font-semibold">{value.title}</p>
                <p className="text-sm text-muted-foreground">{value.text}</p>
              </div>
            ))}
          </div>
          <Button asChild className="mt-8 rounded-full">
            <Link to="/register">
              {site.hero.primary} <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>
      <section className="px-4 pb-24">
        <div className="mx-auto max-w-4xl rounded-[2rem] border border-border bg-card p-8 shadow-soft">
          <h2 className="font-display text-2xl font-semibold text-primary">{about.scopeTitle}</h2>
          <p className="mt-3 text-muted-foreground">{about.scope}</p>
        </div>
      </section>
    </SiteLayout>
  );
}
