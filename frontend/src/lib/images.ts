/**
 * The illustration set, served from public/img.
 *
 * The Lovable export pointed at `*.asset.json` descriptors whose `url` is a
 * path on Lovable's own CDN (`/__l5e/assets-v1/...`). Nothing serves that path
 * outside the editor, so the images 404 in a real build. These files are drawn
 * from the oklch tokens of src/styles.css, so the look is unchanged and
 * nothing depends on an external host.
 */

export const images = {
  hero: "/img/hero.svg",
  palm: "/img/palm.svg",
  olive: "/img/olive.svg",
  manure: "/img/manure.svg",
  veg: "/img/veg.svg",
  fert: "/img/fert.svg",
  farmer: "/img/farmer.svg",
} as const;

/** Picture that best illustrates a waste category code (GET /categories). */
export function categoryImage(code: string | null | undefined): string {
  if (!code) return images.manure;
  if (code.includes("palm") || code.includes("date")) return images.palm;
  if (code.includes("olive")) return images.olive;
  if (code.includes("manure") || code.includes("poultry")) return images.manure;
  if (code.includes("vegetable") || code.includes("fruit")) return images.veg;
  if (code.includes("straw") || code.includes("cereal")) return images.palm;
  return images.manure;
}
