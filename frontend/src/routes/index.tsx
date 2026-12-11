/**
 * The landing page.
 *
 * It explains GHALLA and sends the visitor to the right role — nothing more.
 * No listing, no catalogue, no AI tool, no table: every functional screen
 * lives behind the sign-in. The numbers a visitor would want are not invented
 * here either, so the benefits section states what changes, not a figure.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Coins,
  Factory,
  QrCode,
  Recycle,
  Sprout,
  Truck,
  Wheat,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { InfoCard, LoopStep, RoleCard, SectionTitle } from "@/components/site/Cards";
import { SiteLayout } from "@/components/site/SiteLayout";
import { images } from "@/lib/images";
import { pageHead } from "@/lib/seo";
import { brand, site } from "@/lib/texts";

export const Route = createFileRoute("/")({
  head: () => pageHead(site.hero.title, site.hero.text),
  component: Index,
});

const loopIcons = [Wheat, Factory, Sprout];
const loopImages = [images.palm, images.manure, images.fert];
const roleIcons = { supplier: Wheat, company: Factory, buyer: Sprout } as const;
const benefitIcons = [Coins, Truck, Recycle];
const trustIcons = [BadgeCheck, QrCode, Bot];

function Index() {
  return (
    <SiteLayout>
      {/* Hero */}
      <section className="px-3 pt-3">
        <div className="relative overflow-hidden rounded-[2.5rem]">
          <img
            src={images.hero}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-hero-overlay" />
          <div className="relative mx-auto flex min-h-[82vh] max-w-6xl flex-col justify-end px-6 pb-24 pt-36">
            <span className="w-fit rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-flax backdrop-blur-sm">
              {site.hero.eyebrow}
            </span>
            <p className="mt-6 font-display text-2xl font-semibold tracking-tight text-flax">
              {brand.name}
            </p>
            <h1 className="mt-2 max-w-4xl font-display text-4xl font-semibold leading-[1.05] text-primary-foreground md:text-7xl">
              {site.hero.title}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-primary-foreground/85">{site.hero.text}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-full bg-flax px-7 text-bistre hover:bg-flax/90"
              >
                <Link to="/register">
                  {site.hero.primary} <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-full border-primary-foreground/40 bg-transparent px-7 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/how-it-works">{site.hero.secondary}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* The loop, in three steps */}
      <section className="px-6 py-24">
        <SectionTitle eyebrow={site.loop.eyebrow} title={site.loop.title} text={site.loop.text} />
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {site.loop.steps.map((step, index) => (
            <LoopStep
              key={step.title}
              index={index + 1}
              title={step.title}
              text={step.text}
              image={loopImages[index] ?? images.palm}
              icon={loopIcons[index] ?? Recycle}
            />
          ))}
        </div>
      </section>

      {/* The three roles */}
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
      </section>

      {/* What it changes */}
      <section className="px-6 py-24">
        <SectionTitle eyebrow={site.benefits.eyebrow} title={site.benefits.title} />
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {site.benefits.items.map((item, index) => (
            <InfoCard
              key={item.title}
              title={item.title}
              text={item.text}
              icon={benefitIcons[index] ?? Recycle}
            />
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="px-4 pb-24">
        <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-primary px-6 py-16 text-primary-foreground md:px-14">
          <span className="text-xs font-semibold uppercase tracking-widest text-flax">
            {site.trust.eyebrow}
          </span>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold md:text-5xl">
            {site.trust.title}
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {site.trust.items.map((item, index) => {
              const Icon = trustIcons[index] ?? BadgeCheck;
              return (
                <div key={item.title} className="rounded-3xl bg-primary-foreground/10 p-6">
                  <Icon className="size-6 text-flax" />
                  <h3 className="mt-4 font-display text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-primary-foreground/75">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="px-4 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem]">
          <img
            src={images.farmer}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-hero-overlay" />
          <div className="relative px-6 py-24 text-center">
            <h2 className="mx-auto max-w-3xl font-display text-3xl font-semibold text-primary-foreground md:text-5xl">
              {site.roles.title}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-primary-foreground/80">{site.roles.text}</p>
            <Button
              asChild
              size="lg"
              className="mt-8 h-12 rounded-full bg-flax px-8 text-bistre hover:bg-flax/90"
            >
              <Link to="/register">
                {site.hero.primary} <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
