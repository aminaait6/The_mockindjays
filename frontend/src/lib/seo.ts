import { brand } from "./texts";

/** Per-page head tags. Every content route sets its own (the root only has defaults). */
export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} — ${brand.name}` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — ${brand.name}` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
