/**
 * Pagination for the API's one list shape: {items, total, page, page_size}.
 */

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ui } from "@/lib/texts";

export function Pager({
  page,
  pageSize,
  total,
  onChange,
  pending,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  pending?: boolean | undefined;
}) {
  const pages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  if (total === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{ui.results(total)}</p>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            disabled={page <= 1 || pending}
            onClick={() => onChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
            <span className="sr-only sm:not-sr-only">{ui.previous}</span>
          </Button>
          <span className="text-sm tabular-nums text-muted-foreground">
            {ui.page} {page} / {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            disabled={page >= pages || pending}
            onClick={() => onChange(page + 1)}
          >
            <span className="sr-only sm:not-sr-only">{ui.next}</span>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
