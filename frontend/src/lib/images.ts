/**
 * The illustration set, served from public/img.
 *
 * The Lovable export pointed at `*.asset.json` descriptors whose `url` is a
 * path on Lovable's own CDN (`/__l5e/assets-v1/...`). Nothing serves that path
 * outside the editor, so the images 404 in a real build. These files are drawn
 * from the oklch tokens of src/styles.css, so the look is unchanged and
 * nothing depends on an external host.
 */

/**
 * The landing page's photographs, served from public/img/landing.
 *
 * These are real pictures, not the generated SVGs below: the public home page
 * is the one screen a visitor judges the project on. They are PNG files — the
 * extension says what the bytes are, so nothing here pretends to be a JPEG.
 */
export const landing = {
  hero: "/img/landing/hero.png",
  cta: "/img/landing/cta.png",
  steps: ["/img/landing/step-1.png", "/img/landing/step-2.png", "/img/landing/step-3.png"],
  waste: {
    palm: "/img/landing/waste-palm.png",
    olive: "/img/landing/waste-olive.png",
    manure: "/img/landing/waste-manure.png",
    straw: "/img/landing/waste-straw.png",
  },
  fertilizers: {
    compost: "/img/landing/fert-2.png",
    pomace: "/img/landing/fert-3.png",
    blend: "/img/landing/fert-1.png",
  },
} as const;

export const images = {
  /** The sign-in and sign-up panel. A real photograph, not a drawing. */
  auth: "/img/auth/auth.jpg",
  palm: "/img/palm.svg",
  olive: "/img/olive.svg",
  manure: "/img/manure.svg",
  veg: "/img/veg.svg",
} as const;

/**
 * Photograph that best illustrates a waste category code (GET /categories).
 *
 * Used where the real photo of a listing is not at hand — the next collection
 * on the company's home, say, which knows the category but not the listing's
 * own picture. Falls back to the drawing below for the categories the
 * landing set has no photograph of.
 */
export function categoryPhoto(code: string | null | undefined): string {
  if (!code) return categoryImage(code);
  if (code.includes("palm") || code.includes("date")) return landing.waste.palm;
  if (code.includes("olive")) return landing.waste.olive;
  if (code.includes("manure") || code.includes("poultry")) return landing.waste.manure;
  if (code.includes("straw") || code.includes("cereal")) return landing.waste.straw;
  return categoryImage(code);
}

/** Drawing that best illustrates a waste category code (GET /categories). */
export function categoryImage(code: string | null | undefined): string {
  if (!code) return images.manure;
  if (code.includes("palm") || code.includes("date")) return images.palm;
  if (code.includes("olive")) return images.olive;
  if (code.includes("manure") || code.includes("poultry")) return images.manure;
  if (code.includes("vegetable") || code.includes("fruit")) return images.veg;
  if (code.includes("straw") || code.includes("cereal")) return images.palm;
  return images.manure;
}
