import { brand } from "./texts";

/**
 * Per-page head tags. Every content route sets its own (the root only has
 * defaults).
 *
 * `description` is a meta tag, read by search engines and link previews, not
 * copy shown on the page: a route that has no sentence to spare falls back to
 * the brand description rather than printing one on screen.
 */
export const pageHead = (title: string, description: string = brand.description) => ({
  meta: [
    { title: `${title} · ${brand.name}` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · ${brand.name}` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
