/**
 * The landing page.
 *
 * It explains WasteToWorth and sends the visitor to the right role — nothing more.
 * No listing, no catalogue, no AI tool, no table: every functional screen
 * lives behind the sign-in. The two showcases here are marked "Apercu" and
 * carry no name and no price; the impact band shows measured totals when the
 * public endpoint has any, and the pilot's targets — labelled as targets —
 * when it does not. The blocks themselves live in components/site/Landing.tsx.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Factory, Sprout, Wheat } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ActorCard,
  ImpactBand,
  PreviewCard,
  SearchTeaser,
  useDestination,
} from "@/components/site/Landing";
import { SiteLayout } from "@/components/site/SiteLayout";
import { landing } from "@/lib/images";
import { pageHead } from "@/lib/seo";
import { site } from "@/lib/texts";

export const Route = createFileRoute("/")({
  head: () => pageHead(site.hero.title, site.hero.text),
  component: Index,
});

const actorIcons = [Wheat, Factory, Sprout];
const wasteImages = [
  landing.waste.palm,
  landing.waste.olive,
  landing.waste.manure,
  landing.waste.straw,
];
const fertilizerImages = [
  landing.fertilizers.compost,
  landing.fertilizers.pomace,
  landing.fertilizers.blend,
];

function Index() {
  const wasteTo = useDestination("waste");
  const fertilizersTo = useDestination("fertilizers");

  return (
    <SiteLayout>
      {/* 1. Hero — a full-width photograph under a dark green gradient. The
          top padding clears the fixed navbar, as in the mockup. */}
      <section className="relative pt-16 md:pt-20">
        <div className="relative isolate overflow-hidden">
          <img
            src={landing.hero}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          {/* Two layers: a left-to-right wash so the words sit on green
              whatever the photograph does, then the vertical hero gradient. */}
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-primary/95 via-primary/75 to-primary/25" />
          <div className="absolute inset-0 -z-10 bg-hero-overlay" />

          <div className="mx-auto max-w-7xl px-4 pb-32 pt-16 md:px-8 md:pb-40 md:pt-24">
            <span className="inline-block rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-flax backdrop-blur-sm">
              {site.hero.eyebrow}
            </span>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.1] text-primary-foreground sm:text-5xl md:text-6xl lg:text-7xl">
              {site.hero.title}
            </h1>
            <p className="mt-6 max-w-xl text-base text-primary-foreground/85 md:text-lg">
              {site.hero.text}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button
                asChild
                className="h-12 rounded-full bg-flax px-7 text-bistre hover:bg-flax/90"
              >
                <Link to="/register">
                  {site.hero.primary} <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-12 rounded-full border-primary-foreground/50 bg-transparent px-7 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/how-it-works">{site.hero.secondary}</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* 2. The search teaser, lifted over the bottom edge of the hero. */}
        <div className="relative z-10 mx-auto -mt-24 max-w-7xl px-4 md:-mt-28 md:px-8">
          <SearchTeaser />
        </div>
      </section>

      {/* 3. Un cycle, trois acteurs */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
          <h2 className="text-3xl font-semibold md:text-4xl">{site.loop.title}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">{site.loop.text}</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {site.loop.steps.map((step, index) => (
              <ActorCard
                key={step.title}
                index={index + 1}
                title={step.title}
                text={step.text}
                image={landing.steps[index] ?? landing.steps[0]!}
                icon={actorIcons[index] ?? Wheat}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Dechets agricoles — illustrative cards, never real listings. */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
          <h2 className="text-3xl font-semibold md:text-4xl">{site.waste.title}</h2>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <span className="rounded-full bg-accent/60 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-golden">
              {site.preview}
            </span>
            <Button asChild className="rounded-full px-6">
              <Link to={wasteTo}>
                {site.waste.cta} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {site.waste.items.map((item, index) => (
              <PreviewCard
                key={item.title}
                image={wasteImages[index] ?? wasteImages[0]!}
                category={item.category}
                title={item.title}
                wilaya={item.wilaya}
                quantityKg={item.quantityKg}
                party={item.supplier}
                partyLabel={site.waste.supplierLabel}
                to={wasteTo}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Fertilisants locaux — same discipline, same destination. */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
          <h2 className="text-3xl font-semibold md:text-4xl">{site.fertilizers.title}</h2>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <span className="rounded-full bg-accent/60 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-golden">
              {site.preview}
            </span>
            <Button asChild className="rounded-full px-6">
              <Link to={fertilizersTo}>
                {site.fertilizers.cta} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {site.fertilizers.items.map((item, index) => (
              <PreviewCard
                key={item.title}
                image={fertilizerImages[index] ?? fertilizerImages[0]!}
                category={item.category}
                title={item.title}
                wilaya={item.wilaya}
                quantityKg={item.quantityKg}
                party={item.producer}
                partyLabel={site.fertilizers.classLabel}
                to={fertilizersTo}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. The impact band. */}
      <ImpactBand />

      {/* 7. Closing call to action. */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
        <div className="relative isolate overflow-hidden rounded-3xl">
          <img
            src={landing.cta}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          {/* Bottom-up on a phone, where the card is tall and the words sit
              over the middle of the picture; left-to-right from md, as in the
              mockup. */}
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-primary/95 via-primary/80 to-primary/40 md:bg-linear-to-r md:from-primary/95 md:via-primary/70 md:to-primary/20" />
          <div className="px-6 py-16 md:px-14 md:py-24">
            <h2 className="max-w-2xl text-3xl font-semibold leading-tight text-primary-foreground md:text-5xl">
              {site.cta.title}
            </h2>
            <p className="mt-4 max-w-lg text-primary-foreground/85">{site.cta.text}</p>
            <Button
              asChild
              className="mt-8 h-12 rounded-full bg-flax px-8 text-bistre hover:bg-flax/90"
            >
              <Link to="/register">
                {site.cta.button} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
