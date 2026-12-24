import fields from "@/lib/rentCarPageFields.json";

/**
 * Editable wording for /rent-a-car and /rent-a-car/<vehicle>.
 * The list of fields (default text, admin label, admin tab and group) lives in rentCarPageFields.json.
 * Stored in `public.rent_a_car_page.content` (migration 11). Every key falls back to its default,
 * so the page keeps working before the migration is run or when a key is left empty.
 */

export type RentCarPageKey = keyof typeof fields;
export type RentCarPageContent = Record<RentCarPageKey, string>;

export interface RentCarFieldMeta {
  v: string;
  l: string;
  t: string;
  g: string;
  m?: boolean;
}

export const RENT_CAR_FIELDS = fields as Record<RentCarPageKey, RentCarFieldMeta>;
export const RENT_CAR_PAGE_KEYS = Object.keys(fields) as RentCarPageKey[];

export const DEFAULT_RENT_CAR_PAGE = Object.fromEntries(
  RENT_CAR_PAGE_KEYS.map((k) => [k, RENT_CAR_FIELDS[k].v])
) as RentCarPageContent;

/** Combine stored values with defaults; empty or non-string values fall back to the default wording. */
export function mergeRentCarPage(stored?: Partial<Record<string, unknown>> | null): RentCarPageContent {
  const out = { ...DEFAULT_RENT_CAR_PAGE };
  if (!stored || typeof stored !== "object") return out;
  for (const key of RENT_CAR_PAGE_KEYS) {
    const v = stored[key];
    if (typeof v === "string" && v.trim() !== "") out[key] = v;
  }
  return out;
}

/** Replace {name} placeholders, e.g. fillText("Reserve {vehicle}", { vehicle: "Aqua" }). */
export function fillText(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
