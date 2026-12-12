/**
 * Every string the interface shows, in the current language (RF-T3).
 *
 * The copy itself lives in `src/lib/i18n/fr.ts` and `src/lib/i18n/en.ts`.
 * This module is the single import point, so a page still writes
 *
 *     import { supplier as t } from "@/lib/texts";
 *
 * and knows nothing about languages.
 *
 * How the swap works, and why it is a `let`: an ES module export is a live
 * binding, so when `applyLanguage` reassigns `supplier` here, every module
 * that imported it sees the new object. `LanguageProvider` re-renders the tree
 * right after calling it, so a render never mixes the two languages. The
 * alternative, threading a `useTexts()` hook through every page, would also
 * have to be threaded through the route `head` functions and the module-level
 * constants that use copy, where there is no hook to call.
 *
 * Reading these bindings outside a render is therefore fine, and is what the
 * route `head: () => pageHead(t.title)` functions do.
 */

import { en } from "./i18n/en";
import { fr, type Copy } from "./i18n/fr";

export type Language = "fr" | "en";

/** Every language the interface has copy for. French is the reference. */
export const LANGUAGES: Language[] = ["fr", "en"];

const BUNDLES: Record<Language, Copy> = { fr, en };

let current: Language = "fr";

/** The language the bindings below are currently in. */
export function activeLanguage(): Language {
  return current;
}

export const isLanguage = (value: unknown): value is Language => value === "fr" || value === "en";

// Reassigned by `applyLanguage`, never by anything else, which is why these
// are `let` and not `const`.
export let brand = fr.brand;
export let roleLabels = fr.roleLabels;
export let roleShort = fr.roleShort;
export let listingStatusLabels = fr.listingStatusLabels;
export let offerStatusLabels = fr.offerStatusLabels;
export let collectionStatusLabels = fr.collectionStatusLabels;
export let batchStatusLabels = fr.batchStatusLabels;
export let productClassLabels = fr.productClassLabels;
export let orderStatusLabels = fr.orderStatusLabels;
export let disposalLabels = fr.disposalLabels;
export let disposalHelp = fr.disposalHelp;
export let stageLabels = fr.stageLabels;
export let irrigationLabels = fr.irrigationLabels;
export let processTypeLabels = fr.processTypeLabels;
export let breakdownLabels = fr.breakdownLabels;
export let notices = fr.notices;
export let site = fr.site;
export let about = fr.about;
export let howItWorks = fr.howItWorks;
export let auth = fr.auth;
export let ui = fr.ui;
export let errorPages = fr.errorPages;
export let fields = fr.fields;
export let account = fr.account;
export let dash = fr.dash;
export let onboarding = fr.onboarding;
export let supplier = fr.supplier;
export let company = fr.company;
export let buyer = fr.buyer;
export let admin = fr.admin;
export let passport = fr.passport;
export let assistant = fr.assistant;

/**
 * Point every binding above at one language's bundle.
 *
 * Call it through `LanguageProvider`, not directly: on its own it changes the
 * strings without telling React to render them again.
 */
export function applyLanguage(language: Language): void {
  const copy = BUNDLES[language];
  current = language;
  brand = copy.brand;
  roleLabels = copy.roleLabels;
  roleShort = copy.roleShort;
  listingStatusLabels = copy.listingStatusLabels;
  offerStatusLabels = copy.offerStatusLabels;
  collectionStatusLabels = copy.collectionStatusLabels;
  batchStatusLabels = copy.batchStatusLabels;
  productClassLabels = copy.productClassLabels;
  orderStatusLabels = copy.orderStatusLabels;
  disposalLabels = copy.disposalLabels;
  disposalHelp = copy.disposalHelp;
  stageLabels = copy.stageLabels;
  irrigationLabels = copy.irrigationLabels;
  processTypeLabels = copy.processTypeLabels;
  breakdownLabels = copy.breakdownLabels;
  notices = copy.notices;
  site = copy.site;
  about = copy.about;
  howItWorks = copy.howItWorks;
  auth = copy.auth;
  ui = copy.ui;
  errorPages = copy.errorPages;
  fields = copy.fields;
  account = copy.account;
  dash = copy.dash;
  onboarding = copy.onboarding;
  supplier = copy.supplier;
  company = copy.company;
  buyer = copy.buyer;
  admin = copy.admin;
  passport = copy.passport;
  assistant = copy.assistant;
}
