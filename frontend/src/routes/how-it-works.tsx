import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader, RoleCard, SectionTitle } from "@/components/site/Cards";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Factory, Sprout, Wheat } from "lucide-react";
import { pageHead } from "@/lib/seo";
import { howItWorks, site } from "@/lib/texts";

export const Route = createFileRoute("/how-it-works")({
  head: () => pageHead(howItWorks.title, howItWorks.text),
  component: Page,
});

const roleIcons = { supplier: Wheat, company: Factory, buyer: Sprout } as const;

function Page() {
  return (
    <SiteLayout>
      <PageHeader eyebrow={howItWorks.eyebrow} title={howItWorks.title} text={howItWorks.text} />

      <section className="mx-auto max-w-4xl px-6 py-20">
        <ol className="relative space-y-8 border-l border-border pl-8">
          {howItWorks.journey.map((step, index) => (
            <li key={step.title} className="relative">
              <span className="absolute -left-[2.3rem] grid size-8 place-items-center rounded-full bg-primary font-display text-sm font-semibold text-primary-foreground">
                {index + 1}
              </span>
              <h2 className="font-display text-xl font-semibold text-foreground">{step.title}</h2>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 rounded-[2rem] bg-accent/50 p-8 text-center">
          <Bot className="mx-auto size-8 text-primary" />
          <h3 className="mt-3 font-display text-2xl font-semibold text-primary">
            {howItWorks.aiTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            {howItWorks.aiText}
          </p>
        </div>
      </section>

      <section className="bg-flax-gradient px-6 py-24">
        <SectionTitle
          eyebrow={site.roles.eyebrow}
          title={site.roles.title}
          text={site.roles.text}
        />
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {site.roles.items.map((item) => (
            <RoleCard
              key={item.role}
              role={item.role}
              title={item.title}
              text={item.text}
              icon={roleIcons[item.role as keyof typeof roleIcons] ?? Sprout}
            />
          ))}
        </div>
        <div className="mt-12 text-center">
          <Button asChild variant="outline" className="rounded-full px-6">
            <Link to="/about">
              {site.nav.about} <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>
    </SiteLayout>
  );
}
