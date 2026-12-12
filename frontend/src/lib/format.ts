/**
 * Number, money and date formatting: the units of SRS 10.1, once.
 *
 * Quantities are kilograms, prices DZD per kilogram, distances kilometres.
 * Nothing in the UI converts to tonnes: the API speaks kg and so do we.
 *
 * The locale follows the interface language, so `4 000 kg` in French is
 * `4,000 kg` in English and a date reads the way its reader expects. The unit
 * itself never changes: DZD is DZD, and kg is kg, in either language.
 */

import { activeLanguage } from "./texts";

/** The locale to format in, derived from the language the user picked. */
const locale = (): string => (activeLanguage() === "en" ? "en-GB" : "fr-DZ");

const nf = (digits = 0) =>
  new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** `48 000 DZD`. */
export function formatDZD(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(digits).format(value)} DZD`;
}

/** `2,50 DZD / kg` — a unit price, where the centimes matter. */
export function formatPricePerKg(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(2).format(value)} DZD / kg`;
}

/** `4 000 kg`. */
export function formatKg(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(digits).format(value)} kg`;
}

/**
 * `12,4 t` — kilograms read as tonnes.
 *
 * The one exception to the rule above, and only for the public impact band:
 * a national total runs to seven digits in kg, which no visitor reads. Every
 * screen that works with a quantity still speaks kg.
 */
export function formatTonnes(kg: number | null | undefined): string {
  if (kg == null || Number.isNaN(kg)) return "\u2014";
  return `${nf(1).format(kg / 1000)} t`;
}

/** `29,7 km`. */
export function formatKm(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(1).format(value)} km`;
}

/** `46,2 %`. */
export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(digits).format(value)} %`;
}

/** A plain number with no unit, for ratios such as C/N. */
export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return nf(digits).format(value);
}

/** A 0..1 engine score as a whole percentage: `0.74` -> `74 %`. */
export function formatScore(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${Math.round(value * 100)} %`;
}

/** `11 décembre 2026`, or `11 December 2026`, from an ISO date or date-time. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
}

/** `11/12/2026 08:44`. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(locale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Today as `YYYY-MM-DD`, the shape the API expects for a date field. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** `kg CO2e`, spelled the same way everywhere. */
export function formatCo2(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${nf(1).format(value)} kg CO2e`;
}
