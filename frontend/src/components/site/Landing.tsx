/**
 * The landing page's own building blocks.
 *
 * Two rules hold this file together.
 *
 * 1. **Nothing here is a real listing.** The public site carries no
 *    catalogue: every showcase card is marked "Apercu", carries no name, no
 *    price and no identifier, and leads to the sign-up — or, for a visitor
 *    who already has an account, to the screen in their own space where the
 *    real search lives. The search card over the hero works the same way.
 *
 * 2. **No figure is invented.** The impact band asks the one public endpoint
 *    that has totals, GET /impact/national. When it answers with rows, those
 *    totals are shown as the platform's. When it does not — no data yet, or
 *    every wilaya hidden by rule 13.12 — the band falls back to the pilot's
 *    targets, labelled as targets, so a goal is never read as an achievement.
 */

import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Building2, MapPin, Search, Sprout, Wheat } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import type { UserRole } from "@/lib/api-types";
import { roleHome, useAuth } from "@/lib/auth";
import { formatKg, formatTonnes } from "@/lib/format";
import { keys, useWilayas } from "@/lib/queries";
import { site } from "@/lib/texts";
import { cn } from "@/lib/utils";

// --------------------------------------------------------------------------
// Where a teaser sends the visitor
// --------------------------------------------------------------------------
export type Showcase = "waste" | "fertilizers";

/**
 * The screen a teaser opens: the sign-up for a visitor, and for a signed-in
 * one the page of their own space that actually does this search.
 */
function destination(role: UserRole | null, showcase: Showcase): string {
  if (!role) return "/register";
  if (role === "company") {
    return showcase === "waste" ? "/dashboard/company/marketplace" : "/dashboard/company/products";
  }
  if (role === "farmer") {
    // One farmer account does both sides, so the showcase picks the page.
    return showcase === "fertilizers" ? "/dashboard/farmer/catalog" : "/dashboard/farmer/listings";
  }
  return roleHome[role];
}

/** The destination for the current session, recomputed as it resolves. */
export function useDestination(showcase: Showcase): string {
  const { status, role } = useAuth();
  return destination(status === "authenticated" ? role : null, showcase);
}

// --------------------------------------------------------------------------
// The search card over the hero
// --------------------------------------------------------------------------

/**
 * A teaser, not a search. It fetches nothing but the wilaya list — the one
 * reference the public API serves — and submitting it opens the real search
 * instead of pretending to run one here.
 */
export function SearchTeaser() {
  const navigate = useNavigate();
  const wilayas = useWilayas();
  const [showcase, setShowcase] = useState<Showcase>("waste");
  const [query, setQuery] = useState("");
  const [wilaya, setWilaya] = useState("all");
  const target = useDestination(showcase);

  // The terms are deliberately dropped: no public screen can answer them, and
  // carrying them to a sign-up form that has no field for them would be a
  // promise the next page cannot keep. site.search.note says so on the card.
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void navigate({ to: target });
  }

  const tabs = [
    { id: "waste" as const, label: site.search.wasteTab, icon: Wheat },
    { id: "fertilizers" as const, label: site.search.fertTab, icon: Sprout },
  ];

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-3xl border border-border/60 bg-card p-4 shadow-float md:p-6"
    >
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setShowcase(tab.id)}
            aria-pressed={showcase === tab.id}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              showcase === tab.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground/70 hover:bg-muted/70",
            )}
          >
            <tab.icon className="size-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={showcase === "waste" ? site.search.wasteTab : site.search.fertTab}
            placeholder={
              showcase === "waste" ? site.search.wastePlaceholder : site.search.fertPlaceholder
            }
            className="h-12 rounded-full border-border/70 bg-background pl-11 text-sm"
          />
        </div>

        <Select value={wilaya} onValueChange={setWilaya}>
          <SelectTrigger
            aria-label={site.search.wilaya}
            className="h-12 w-full rounded-full border-border/70 px-5 text-sm md:w-56"
          >
            {/* A <div>, not a <span>: the trigger applies line-clamp-1 to its
                direct <span> children, which turns them into -webkit-box and
                breaks the icon's alignment with the value. */}
            <div className="flex min-w-0 items-center gap-2">
              <MapPin className="size-4 shrink-0 text-muted-foreground" />
              <SelectValue placeholder={site.search.wilayaAll} />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{site.search.wilayaAll}</SelectItem>
            {(wilayas.data ?? []).map((item) => (
              <SelectItem key={item.code} value={item.name}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button type="submit" className="h-12 rounded-full px-8 md:w-auto">
          {site.search.submit}
        </Button>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">{site.search.note}</p>
    </form>
  );
}

// --------------------------------------------------------------------------
// "Un cycle, trois acteurs"
// --------------------------------------------------------------------------
export function ActorCard({
  index,
  title,
  text,
  image,
  icon: Icon,
}: {
  index: number;
  title: string;
  text: string;
  image: string;
  icon: typeof Wheat;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-soft">
      <div className="aspect-[16/10] overflow-hidden">
        <img src={image} alt="" loading="lazy" className="size-full object-cover" />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between">
          <span className="grid size-9 place-items-center rounded-xl bg-accent/60 text-primary">
            <Icon className="size-5" />
          </span>
          <span className="text-sm font-semibold text-golden">0{index}</span>
        </div>
        <h3 className="mt-4 text-lg font-semibold">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
    </article>
  );
}

// --------------------------------------------------------------------------
// The two showcases
// --------------------------------------------------------------------------

/**
 * One illustrative card. It is a link, so it behaves like the listing it
 * stands for — and the "Apercu" chip says, on the card itself, that it is
 * not one.
 */
export function PreviewCard({
  image,
  category,
  title,
  wilaya,
  quantityKg,
  party,
  partyLabel,
  to,
}: {
  image: string;
  category: string;
  title: string;
  wilaya: string;
  quantityKg: number;
  party: string;
  partyLabel: string;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-soft transition-transform hover:-translate-y-1"
    >
      <div className="aspect-[16/9] overflow-hidden">
        <img
          src={image}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-accent/60 px-3 py-1 text-xs font-medium text-golden">
            {category}
          </span>
          <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {site.preview}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold leading-snug">{title}</h3>

        <dl className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" />
            <dt className="sr-only">{site.search.wilaya}</dt>
            <dd>{wilaya}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="size-4 shrink-0" />
            <dt className="sr-only">{partyLabel}</dt>
            <dd>{party}</dd>
          </div>
        </dl>

        <p className="mt-4 border-t border-border/70 pt-4 text-lg font-semibold text-primary">
          {formatKg(quantityKg)}
        </p>

        <span className="mt-4 inline-flex items-center justify-between rounded-full border border-border/70 px-4 py-2.5 text-sm font-medium transition-colors group-hover:border-primary group-hover:text-primary">
          {site.previewCta}
          <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

// --------------------------------------------------------------------------
// The impact band
// --------------------------------------------------------------------------
type Stat = { value: string; label: string };

/** The totals GET /impact/national allows, or null when it has none. */
function realStats(
  rows: {
    wilaya: string | null;
    category: string | null;
    waste_valorised_kg: number;
    waste_diverted_kg: number;
  }[],
): Stat[] | null {
  if (rows.length === 0) return null;

  const valorised = rows.reduce((total, row) => total + row.waste_valorised_kg, 0);
  const diverted = rows.reduce((total, row) => total + row.waste_diverted_kg, 0);

  // Wilayas and categories are counted, never contributors: the rows are
  // grouped by (wilaya, category), so adding their contributor counts would
  // count the same farm once per category it supplies.
  const wilayas = new Set(rows.map((row) => row.wilaya).filter(Boolean)).size;
  const categories = new Set(rows.map((row) => row.category).filter(Boolean)).size;

  return [
    { value: formatTonnes(valorised), label: site.impact.real.valorised },
    { value: formatTonnes(diverted), label: site.impact.real.diverted },
    { value: String(wilayas), label: site.impact.real.wilayas },
    { value: String(categories), label: site.impact.real.categories },
  ];
}

export function ImpactBand() {
  const national = useQuery({
    queryKey: keys.impactNational(),
    queryFn: () => api.nationalImpact(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const measured = national.data ? realStats(national.data.items) : null;
  const stats = measured ?? site.impact.pilot;
  const label = measured ? site.impact.realLabel : site.impact.pilotLabel;
  const note = measured ? site.impact.realNote : site.impact.pilotNote;

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
        <span className="inline-block rounded-full bg-flax/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-flax">
          {label}
        </span>
        <h2 className="mt-4 text-3xl font-semibold md:text-4xl">{site.impact.title}</h2>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-5 py-6"
            >
              <p className="text-3xl font-semibold text-flax md:text-4xl">{stat.value}</p>
              <p className="mt-2 text-sm text-primary-foreground/80">{stat.label}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-xs text-primary-foreground/65">
          {national.isPending ? site.impact.loading : note}
        </p>
      </div>
    </section>
  );
}
