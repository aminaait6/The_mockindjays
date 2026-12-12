/**
 * The small signals that carry the product discipline (SRS 1.2, 6, 13).
 *
 * Every AI answer wears "Suggestion a verifier"; every reference value without
 * a verified source wears "Indicatif"; a product's composition is only ever
 * called verified when the laboratory report has been validated. These are
 * components rather than copy-pasted spans so the rule cannot be forgotten.
 */

import { BadgeCheck, Clock, Info, ShieldAlert, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import {
  batchStatusLabels,
  breakdownLabels,
  collectionStatusLabels,
  listingStatusLabels,
  notices,
  offerStatusLabels,
  orderStatusLabels,
} from "@/lib/texts";
import type {
  BatchStatus,
  CollectionStatus,
  ListingStatus,
  OfferStatus,
  OrderStatus,
} from "@/lib/api-types";
import { formatScore } from "@/lib/format";

type Tone = "neutral" | "positive" | "warning" | "danger" | "info";

const toneClass: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  positive: "bg-secondary text-secondary-foreground",
  warning: "bg-accent/70 text-golden",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-primary/10 text-primary",
};

export function Pill({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const listingTone: Record<ListingStatus, Tone> = {
  open: "positive",
  reserved: "warning",
  collected: "info",
  closed: "neutral",
};
const offerTone: Record<OfferStatus, Tone> = {
  pending: "warning",
  accepted: "positive",
  rejected: "danger",
  withdrawn: "neutral",
};
const collectionTone: Record<CollectionStatus, Tone> = {
  pending: "neutral",
  scheduled: "warning",
  collected: "positive",
};
const batchTone: Record<BatchStatus, Tone> = {
  planned: "neutral",
  in_progress: "warning",
  completed: "positive",
};
const orderTone: Record<OrderStatus, Tone> = {
  placed: "warning",
  confirmed: "info",
  delivered: "positive",
  cancelled: "neutral",
};

export const ListingBadge = ({ status }: { status: ListingStatus }) => (
  <Pill tone={listingTone[status]}>{listingStatusLabels[status]}</Pill>
);
export const OfferBadge = ({ status }: { status: OfferStatus }) => (
  <Pill tone={offerTone[status]}>{offerStatusLabels[status]}</Pill>
);
export const CollectionBadge = ({ status }: { status: CollectionStatus }) => (
  <Pill tone={collectionTone[status]}>{collectionStatusLabels[status]}</Pill>
);
export const BatchBadge = ({ status }: { status: BatchStatus }) => (
  <Pill tone={batchTone[status]}>{batchStatusLabels[status]}</Pill>
);
export const OrderBadge = ({ status }: { status: OrderStatus }) => (
  <Pill tone={orderTone[status]}>{orderStatusLabels[status]}</Pill>
);

/** RF-T5: no AI result is ever shown without this. */
export const AiBadge = () => (
  <Pill tone="warning">
    <Sparkles className="size-3" /> {notices.ai}
  </Pill>
);

/** Business rule 13.10 / 13.13: unsourced reference data is indicative. */
export const IndicativeBadge = ({ label = notices.indicative }: { label?: string }) => (
  <Pill tone="neutral" className="border border-border">
    <Info className="size-3" /> {label}
  </Pill>
);

/** Business rule 13.5: unverified until an admin validates the report. */
export function LabBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <Pill tone="positive">
      <BadgeCheck className="size-3.5" /> {notices.labVerified}
    </Pill>
  ) : (
    <Pill tone="warning">
      <Clock className="size-3.5" /> {notices.labPending}
    </Pill>
  );
}

/** The flax warning panel used for every AI answer and every hard rule. */
export function Notice({
  tone = "warning",
  title,
  children,
}: {
  tone?: "warning" | "danger" | "info" | undefined;
  title?: string | undefined;
  children?: ReactNode;
}) {
  const style =
    tone === "danger"
      ? "border-destructive/40 bg-destructive/5 text-foreground"
      : tone === "info"
        ? "border-border bg-muted text-foreground"
        : "border-golden/40 bg-flax/30 text-foreground";
  const Icon = tone === "danger" ? ShieldAlert : tone === "info" ? Info : Sparkles;
  return (
    <div className={cn("flex gap-3 rounded-2xl border p-3 text-sm", style)}>
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "danger" ? "text-destructive" : tone === "info" ? "text-primary" : "text-golden",
        )}
      />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children ? <div className={title ? "mt-0.5" : undefined}>{children}</div> : null}
      </div>
    </div>
  );
}

/** The 0..1 engine score, as the circle the design already uses. */
export function ScoreRing({ score, className }: { score: number; className?: string | undefined }) {
  const tone =
    score >= 0.85
      ? "bg-secondary text-secondary-foreground"
      : score >= 0.7
        ? "bg-flax text-bistre"
        : "bg-muted text-golden";
  return (
    <span
      className={cn(
        "grid size-14 shrink-0 place-items-center rounded-full font-display text-base font-semibold",
        tone,
        className,
      )}
    >
      {formatScore(score)}
    </span>
  );
}

/** The matcher's weighted breakdown: type, quantity, distance, timing. */
export function BreakdownBars({ breakdown }: { breakdown: Record<string, number> }) {
  const order = ["type", "quantity", "distance", "timing"];
  const rows = Object.entries(breakdown).sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  return (
    <dl className="grid gap-2">
      {rows.map(([key, value]) => (
        <div key={key} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
          <dt className="truncate text-xs text-muted-foreground">{breakdownLabels[key] ?? key}</dt>
          <dd className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-secondary"
              style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
            />
          </dd>
          <dd className="text-right text-xs font-medium tabular-nums">{formatScore(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A labelled value, the shape used by every detail panel. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string | undefined;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-foreground">{children}</dd>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
