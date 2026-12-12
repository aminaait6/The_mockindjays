/**
 * The public site's building blocks.
 *
 * Section headings, the page header, the three loop steps and the three role
 * cards. Nothing here fetches anything: the public pages carry no listing, no
 * catalogue and no AI tool.
 */

import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { UserRole } from "@/lib/api-types";
import { site } from "@/lib/texts";

export function SectionTitle({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string | undefined;
}) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <span className="inline-block rounded-full bg-accent/70 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-golden">
        {eyebrow}
      </span>
      <h2 className="mt-4 font-display text-3xl font-semibold text-primary md:text-5xl">{title}</h2>
      {text && <p className="mt-4 text-muted-foreground">{text}</p>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string | undefined;
}) {
  return (
    <section className="bg-flax-gradient px-6 pb-14 pt-36">
      <div className="mx-auto max-w-6xl">
        <span className="text-xs font-semibold uppercase tracking-widest text-golden">
          {eyebrow}
        </span>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold text-primary md:text-6xl">
          {title}
        </h1>
        {text ? <p className="mt-4 max-w-2xl text-muted-foreground">{text}</p> : null}
      </div>
    </section>
  );
}

/** One of the three steps of the loop: waste, transformation, fertilizer. */
export function LoopStep({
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
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <article className="overflow-hidden rounded-3xl bg-card shadow-soft">
      <div className="relative aspect-[5/4]">
        <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        <span className="absolute left-4 top-4 grid size-10 place-items-center rounded-full bg-card font-display font-semibold text-primary">
          0{index}
        </span>
      </div>
      <div className="p-6">
        <Icon className="size-6 text-secondary" />
        <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
      </div>
    </article>
  );
}

/**
 * A role card. Its button opens /register with the role already chosen, so the
 * visitor never has to pick twice.
 */
export function RoleCard({
  role,
  title,
  text,
  icon: Icon,
}: {
  role: UserRole;
  title: string;
  text?: string | undefined;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-soft transition-transform hover:-translate-y-1">
      <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-4 font-display text-xl font-semibold">{title}</h3>
      {text ? <p className="mt-2 flex-1 text-sm text-muted-foreground">{text}</p> : null}
      <Button asChild className="mt-6 w-fit rounded-full">
        <Link to="/register" search={{ role }}>
          {site.roles.cta} <ArrowRight className="size-4" />
        </Link>
      </Button>
    </article>
  );
}

/** A short benefit or trust statement. */
export function InfoCard({
  title,
  text,
  icon: Icon,
  className = "",
}: {
  title: string;
  text: string;
  icon: ComponentType<{ className?: string }>;
  className?: string | undefined;
}) {
  return (
    <article className={`rounded-3xl border border-border bg-card p-6 shadow-soft ${className}`}>
      <Icon className="size-6 text-secondary" />
      <h3 className="mt-3 font-display text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </article>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return <div className="space-y-4 text-muted-foreground">{children}</div>;
}
