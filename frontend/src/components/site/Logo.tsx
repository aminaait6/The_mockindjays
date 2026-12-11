import { Link } from "@tanstack/react-router";

import { brand } from "@/lib/texts";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <circle cx="16" cy="16" r="16" className="fill-primary" />
      <path d="M16 7c5 2 8 6 7 11-1 4-5 7-9 6 0-5 1-9 2-17Z" className="fill-secondary" />
      <path d="M16 7c-1 8-2 12-2 17-4-1-6-5-5-9 1-4 4-7 7-8Z" className="fill-accent" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <LogoMark />
      <span
        className={cn(
          "font-display text-lg font-semibold tracking-tight",
          light ? "text-primary-foreground" : "text-primary",
        )}
      >
        {brand.name}
      </span>
    </Link>
  );
}
