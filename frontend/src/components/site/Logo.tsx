/**
 * The WasteToWorth lockup: the mark from public/logo.png, then the name.
 *
 * The mark is a raster file rather than an inline SVG, so it is the one the
 * brand owns and not a redrawing of it. It carries no text of its own in the
 * layout's sense: the name beside it is real text, so it is read, searched
 * and translated like the rest of the page.
 */

import { Link } from "@tanstack/react-router";

import { brand } from "@/lib/texts";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string | undefined }) {
  return (
    <img
      src="/logo.png"
      alt=""
      width={40}
      height={40}
      className={cn("size-10 shrink-0 object-contain", className)}
    />
  );
}

export function Logo({
  light = false,
  className,
  markClassName,
}: {
  light?: boolean;
  className?: string | undefined;
  markClassName?: string | undefined;
}) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span
        className={cn(
          "text-xl font-semibold tracking-tight",
          light ? "text-primary-foreground" : "text-primary",
        )}
      >
        {brand.name}
      </span>
    </Link>
  );
}
