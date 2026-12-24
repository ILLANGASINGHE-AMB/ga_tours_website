import fields from "@/lib/eventsPageFields.json";

/**
 * Editable wording for /wedding-and-events and /wedding-and-events/<vehicle>.
 * The list of fields (default text, admin label, admin tab and group) lives in eventsPageFields.json.
 * Stored in `public.events_page.content` (migration 12). Every key falls back to its default,
 * so the page keeps working before the migration is run or when a key is left empty.
 */

export type EventsPageKey = keyof typeof fields;
export type EventsPageContent = Record<EventsPageKey, string>;

export interface EventsFieldMeta {
  v: string;
  l: string;
  t: string;
  g: string;
  m?: boolean;
}

export const EVENTS_FIELDS = fields as Record<EventsPageKey, EventsFieldMeta>;
export const EVENTS_PAGE_KEYS = Object.keys(fields) as EventsPageKey[];

export const DEFAULT_EVENTS_PAGE = Object.fromEntries(
  EVENTS_PAGE_KEYS.map((k) => [k, EVENTS_FIELDS[k].v])
) as EventsPageContent;

/** Combine stored values with defaults; empty or non-string values fall back to the default wording. */
export function mergeEventsPage(stored?: Partial<Record<string, unknown>> | null): EventsPageContent {
  const out = { ...DEFAULT_EVENTS_PAGE };
  if (!stored || typeof stored !== "object") return out;
  for (const key of EVENTS_PAGE_KEYS) {
    const v = stored[key];
    if (typeof v === "string" && v.trim() !== "") out[key] = v;
  }
  return out;
}

/** Replace {name} placeholders, e.g. fillText("Reserve {vehicle}", { vehicle: "Aqua" }). */
export function fillText(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
