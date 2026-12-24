"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { FAQItem } from "@/types/cms";
import {
  DEFAULT_EVENTS_PAGE,
  EVENTS_FIELDS,
  EVENTS_PAGE_KEYS,
  type EventsPageContent,
  type EventsPageKey,
} from "@/lib/eventsPage";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types/cms";
import { FaqPanel, TextsPanel, VehicleHeroPanel } from "@/components/admin/pageEditorShared";

type SubTab = "hero" | "occasions" | "texts" | "form" | "message" | "faq" | "detail" | "access";

const SUB_TABS: { id: SubTab; label: string; hint: string }[] = [
  { id: "hero", label: "Hero & Vehicles", hint: "Hero button and per-vehicle hero text" },
  { id: "occasions", label: "Occasions", hint: "“Every Special Occasion” section" },
  { id: "texts", label: "Headings & Texts", hint: "Section headings, notice and success messages" },
  { id: "form", label: "Quotation Form", hint: "Form labels, placeholders and duration choices" },
  { id: "message", label: "WhatsApp Message", hint: "Wording of the message customers send" },
  { id: "faq", label: "FAQs", hint: "Questions at the bottom of the page" },
  { id: "detail", label: "Vehicle Page", hint: "Wording on each /wedding-and-events/<vehicle> page" },
  { id: "access", label: "Screen Reader", hint: "Hidden labels read aloud by screen readers" },
];

/** Fields of one admin tab, grouped by their `g` (group) name, in the order of the field list. */
function groupsFor(tab: SubTab) {
  const groups = new Map<string, EventsPageKey[]>();
  for (const key of EVENTS_PAGE_KEYS) {
    const meta = EVENTS_FIELDS[key];
    if (meta.t !== tab) continue;
    groups.set(meta.g, [...(groups.get(meta.g) ?? []), key]);
  }
  return [...groups.entries()];
}

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";

export function EventsPageEditor({
  content,
  faqs,
  vehicles,
  onChangeVehicles,
  onSaveVehicles,
  onSaveContent,
  onSaveFaqs,
  goTo,
}: {
  content: EventsPageContent;
  faqs: FAQItem[];
  vehicles: Vehicle[];
  onChangeVehicles: (next: Vehicle[]) => void;
  onSaveVehicles: (next: Vehicle[], summary?: string) => Promise<boolean>;
  onSaveContent: (next: EventsPageContent, summary?: string) => Promise<boolean>;
  onSaveFaqs: (next: FAQItem[], summary?: string) => Promise<boolean>;
  goTo: (tab: "services" | "fleet") => void;
}) {
  const [sub, setSub] = useState<SubTab>("hero");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-xl font-semibold leading-tight text-ink lg:text-3xl">Wedding & Events Page</h1>
        <p className="mt-1 text-xs text-ink-muted lg:text-sm">
          Everything on <span className="font-semibold">/wedding-and-events</span>, in the same order as the page.{" "}
          <a href="/wedding-and-events" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink underline">
            Open page <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            title={t.hint}
            onClick={() => setSub(t.id)}
            className={cn("shrink-0 rounded-full px-4 py-2 text-xs font-bold", sub === t.id ? "bg-ink text-white" : "border border-border-soft bg-white text-ink-muted")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {groupsFor(sub).map(([group, keys]) => (
          <TextsPanel<EventsPageContent>
            key={`${sub}-${group}`}
            content={content}
            defaults={DEFAULT_EVENTS_PAGE}
            onSave={onSaveContent}
            title={group}
            summaryName="Wedding & Events page"
            grid={keys.length > 6 && !keys.some((k) => EVENTS_FIELDS[k].m)}
            fields={keys.map((k) => ({ key: k, label: EVENTS_FIELDS[k].l, multiline: EVENTS_FIELDS[k].m }))}
          />
        ))}

        {sub === "hero" && (
          <VehicleHeroPanel vehicles={vehicles} service="wedding-and-events" onChange={onChangeVehicles} onSave={onSaveVehicles} goTo={goTo} />
        )}

        {sub === "occasions" && (
          <div className={cn(card, "space-y-2")}>
            <h2 className="font-semibold">The occasion cards themselves</h2>
            <p className="text-xs text-ink-muted">
              Each card (photo, title, description) is edited under Services → Wedding &amp; Events. The same titles also fill the “Event Type” list in the form.
            </p>
            <button type="button" onClick={() => goTo("services")} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white">Open Services</button>
          </div>
        )}

        {sub === "faq" && <FaqPanel faqs={faqs} onSave={onSaveFaqs} service="wedding-and-events" relevantLabel="Shown on /wedding-and-events" />}
      </div>
    </div>
  );
}
