/**
 * Loading, empty and error states — the three screens a list always needs.
 *
 * An empty state is never a dead end: it says what to do next and carries the
 * button that does it (UX requirement of the integration brief).
 */

import { Link } from "@tanstack/react-router";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { ui } from "@/lib/texts";

/** Rows of the same height as a table line, for a list that is loading. */
export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={ui.loading}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  );
}

/** Card-shaped skeletons, for a grid that is loading. */
export function LoadingCards({
  count = 3,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${className}`}
      aria-busy="true"
      aria-label={ui.loading}
    >
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="h-44 w-full rounded-3xl" />
      ))}
    </div>
  );
}

/** Four stat-card skeletons, matching the overview grid. */
export function LoadingStats({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="h-32 w-full rounded-3xl" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon?: ComponentType<{ className?: string }> | undefined;
  title: string;
  /** Optional: most empty states say enough with a title and an action. */
  text?: string | undefined;
  /** Either a link to the next step, or a button the caller renders. */
  action?: { label: string; to?: string; onClick?: () => void } | ReactNode;
}) {
  const button =
    action && typeof action === "object" && "label" in action ? (
      action.to ? (
        <Button asChild className="mt-5 rounded-full">
          <Link to={action.to}>{action.label}</Link>
        </Button>
      ) : (
        <Button className="mt-5 rounded-full" onClick={action.onClick}>
          {action.label}
        </Button>
      )
    ) : (
      action
    );

  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-muted/40 px-6 py-12 text-center">
      {Icon && (
        <span className="grid size-14 place-items-center rounded-full bg-accent/60 text-primary">
          <Icon className="size-6" />
        </span>
      )}
      <h3 className="mt-4 font-display text-lg font-semibold text-foreground">{title}</h3>
      {text ? <p className="mt-2 max-w-md text-sm text-muted-foreground">{text}</p> : null}
      {button}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-6 sm:flex-row sm:items-center">
      <AlertTriangle className="size-6 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{ui.errorTitle}</p>
        <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
      </div>
      {onRetry && (
        <Button variant="outline" className="shrink-0 rounded-full" onClick={onRetry}>
          <RefreshCw className="size-4" /> {ui.retry}
        </Button>
      )}
    </div>
  );
}

/**
 * Loading / error / content in one place, so a route body stays readable.
 *
 * `isEmpty` and `empty` are optional: pass them and the empty state replaces
 * the children when the query came back with nothing.
 */
export function QueryState({
  isPending,
  error,
  refetch,
  loading,
  isEmpty,
  empty,
  children,
}: {
  isPending: boolean;
  error: unknown;
  refetch?: (() => void) | undefined;
  loading?: ReactNode;
  isEmpty?: boolean | undefined;
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (isPending) return <>{loading ?? <LoadingRows />}</>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (isEmpty && empty) return <>{empty}</>;
  return <>{children}</>;
}
