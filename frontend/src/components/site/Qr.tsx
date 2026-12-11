/**
 * The batch QR code (RF-T6).
 *
 * Rendered as an SVG in the browser, with no call to an image service: the
 * passport page works offline and nothing about a batch leaves the machine.
 * The code below it is the readable DZ-YYYY-NNN, as section 12 requires.
 */

import QRCode from "react-qr-code";

export function Qr({
  value,
  code,
  caption,
  size = 160,
}: {
  /** What the code encodes — the absolute passport URL. */
  value: string;
  /** The readable batch code, printed under the QR. */
  code?: string | undefined;
  caption?: string | undefined;
  size?: number | undefined;
}) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border border-border bg-card p-3">
        <QRCode
          value={value}
          size={size}
          bgColor="transparent"
          fgColor="var(--bistre)"
          style={{ height: "auto", maxWidth: "100%", width: size }}
        />
      </div>
      {code && <p className="font-display text-sm font-semibold tracking-wide">{code}</p>}
      {caption && (
        <figcaption className="max-w-48 text-center text-xs text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** Absolute URL of a passport, safe to call during SSR. */
export function passportUrl(slug: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/passport/${slug}`;
}
