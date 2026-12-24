"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { FAQItem } from "@/types/cms";
import {
  DEFAULT_RENT_CAR_PAGE,
  RENT_CAR_FIELDS,
  RENT_CAR_PAGE_KEYS,
  type RentCarPageContent,
  type RentCarPageKey,
} from "@/lib/rentCarPage";
import { cn } from "@/lib/utils";
import { FaqPanel, TextsPanel } from "@/components/admin/pageEditorShared";

type SubTab = "hero" | "fleet" | "calc" | "reserve" | "message" | "faq" | "detail" | "access";

const SUB_TABS: { id: SubTab; label: string; hint: string }[] = [
  { id: "hero", label: "Hero & Showroom", hint: "Top showroom buttons and the expandable details panel" },
  { id: "fleet", label: "Highlights & Fleet", hint: "Numbers strip, fleet heading, story sections" },
  { id: "calc", label: "Price Calculator", hint: "Estimate section" },
  { id: "reserve", label: "Reservation Form", hint: "The 5-step reservation form" },
  { id: "message", label: "WhatsApp Message", hint: "Wording of the message customers send" },
  { id: "faq", label: "Requirements & FAQs", hint: "Rental requirements and FAQs" },
  { id: "detail", label: "Vehicle Page", hint: "Wording on each /rent-a-car/<vehicle> page" },
  { id: "access", label: "Screen Reader", hint: "Hidden labels and picture descriptions" },
];

/** Fields of one admin tab, grouped by their `g` (group) name, in the order of the field list. */
function groupsFor(tab: SubTab) {
  const groups = new Map<string, RentCarPageKey[]>();
  for (const key of RENT_CAR_PAGE_KEYS) {
    const meta = RENT_CAR_FIELDS[key];
    if (meta.t !== tab) continue;
    groups.set(meta.g, [...(groups.get(meta.g) ?? []), key]);
  }
  return [...groups.entries()];
}

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";

export function RentCarPageEditor({
  content,
  faqs,
  onSaveContent,
  onSaveFaqs,
  goTo,
}: {
  content: RentCarPageContent;
  faqs: FAQItem[];
  onSaveContent: (next: RentCarPageContent, summary?: string) => Promise<boolean>;
  onSaveFaqs: (next: FAQItem[], summary?: string) => Promise<boolean>;
  goTo: (tab: "services" | "fleet") => void;
}) {
  const [sub, setSub] = useState<SubTab>("hero");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-xl font-semibold leading-tight text-ink lg:text-3xl">Rent a Car Page</h1>
        <p className="mt-1 text-xs text-ink-muted lg:text-sm">
          Everything on <span className="font-semibold">/rent-a-car</span>, in the same order as the page.{" "}
          <a href="/rent-a-car" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink underline">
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
        {sub === "hero" && (
          <div className={cn(card, "space-y-2")}>
            <h2 className="font-semibold">Vehicle names, prices, photos and cutouts</h2>
            <p className="text-xs text-ink-muted">
              The vehicle shown in the hero (name, daily price, colour, specs, transparent cutout, backdrop word) is edited in Our Fleet.
            </p>
            <button type="button" onClick={() => goTo("fleet")} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white">Open Our Fleet</button>
          </div>
        )}

        {groupsFor(sub).map(([group, keys]) => (
          <TextsPanel<RentCarPageContent>
            key={`${sub}-${group}`}
            content={content}
            defaults={DEFAULT_RENT_CAR_PAGE}
            onSave={onSaveContent}
            title={group}
            summaryName="Rent a Car page"
            grid={keys.length > 6 && !keys.some((k) => RENT_CAR_FIELDS[k].m)}
            fields={keys.map((k) => ({ key: k, label: RENT_CAR_FIELDS[k].l, multiline: RENT_CAR_FIELDS[k].m }))}
          />
        ))}

        {sub === "fleet" && (
          <div className={cn(card, "space-y-2")}>
            <h2 className="font-semibold">“Why rent with GA Tours” story sections</h2>
            <p className="text-xs text-ink-muted">
              The photo-and-text bands below the fleet are edited under Services → Rent a Car, since each service has its own.
            </p>
            <button type="button" onClick={() => goTo("services")} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white">Open Services</button>
          </div>
        )}

        {sub === "faq" && <FaqPanel faqs={faqs} onSave={onSaveFaqs} service="rent-a-car" relevantLabel="Shown on /rent-a-car" />}
      </div>
    </div>
  );
}
