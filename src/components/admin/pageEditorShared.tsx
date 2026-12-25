"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, Trash2 } from "lucide-react";
import type { FAQItem, Vehicle } from "@/types/cms";
import { cn, generateId } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { TextField, inputCls, labelCls } from "@/components/admin/shared";

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";

export function SaveBar({ dirty, saving, onSave, label }: { dirty: boolean; saving: boolean; onSave: () => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-white p-3 sm:p-4">
      <p className="flex items-center gap-2 text-xs text-ink-muted">
        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-dark" />}
        {saving ? "Saving changes…" : dirty ? "You have unsaved changes." : "All changes saved."}
      </p>
      <button
        type="button"
        disabled={saving || !dirty}
        onClick={onSave}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition disabled:opacity-60",
          dirty ? "bg-accent-dark hover:brightness-105" : "bg-forest"
        )}
      >
        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {saving ? "Saving…" : label}
      </button>
    </div>
  );
}

/** A group of text fields saved into a page-content table (tourism_page, rent_a_car_page, ...). */

export function TextsPanel<T extends { [K in keyof T]: string }>({
  content,
  defaults,
  onSave,
  title,
  fields,
  grid = false,
  summaryName = "Page",
}: {
  content: T;
  defaults: T;
  onSave: (next: T, summary?: string) => Promise<boolean>;
  title: string;
  fields: { key: keyof T & string; label: string; multiline?: boolean }[];
  grid?: boolean;
  summaryName?: string;
}) {
  const { notify } = useAdminUi();
  const [values, setValues] = useState<T>(content);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    // Empty fields fall back to the standard wording instead of leaving a blank on the page.
    const next = { ...values };
    for (const f of fields) if (!next[f.key].trim()) next[f.key] = defaults[f.key] as T[typeof f.key];
    setSaving(true);
    try {
      if (await onSave(next, `${summaryName}: ${title} saved and live.`)) {
        setValues(next);
        setDirty(false);
      }
    } catch {
      notify("error", "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className={cn(card, "space-y-4")}>
        <h2 className="font-semibold">{title}</h2>
        <div className={cn(grid ? "grid gap-3 sm:grid-cols-2" : "space-y-3")}>
          {fields.map((f) => (
            <div key={f.key}>
              <TextField
                label={f.label}
                multiline={f.multiline}
                rows={3}
                value={values[f.key]}
                onChange={(v) => {
                  setValues({ ...values, [f.key]: v });
                  setDirty(true);
                }}
              />
              {values[f.key] !== defaults[f.key] && (
                <button
                  type="button"
                  onClick={() => {
                    setValues({ ...values, [f.key]: defaults[f.key] });
                    setDirty(true);
                  }}
                  className="mt-1 text-[11px] font-semibold text-ink-muted underline"
                >
                  Reset to standard wording
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={save} label="Save" />
    </div>
  );
}



const FAQ_SERVICES: { value: string; label: string }[] = [
  { value: "general", label: "All pages (general)" },
  { value: "tourism", label: "Tourism" },
  { value: "rent-a-car", label: "Rent a Car" },
  { value: "wedding-and-events", label: "Weddings & Events" },
];

/** FAQ editor. `service` decides which FAQs count as "shown on this page" and what new ones default to. */
export function FaqPanel({
  faqs,
  onSave,
  service,
  relevantLabel,
}: {
  faqs: FAQItem[];
  onSave: (next: FAQItem[], summary?: string) => Promise<boolean>;
  service: FAQItem["service"];
  relevantLabel: string;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [items, setItems] = useState<FAQItem[]>(() => [...faqs].sort((a, b) => a.order - b.order));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"relevant" | "all">("relevant");

  const change = (next: FAQItem[]) => {
    setItems(next.map((f, i) => ({ ...f, order: i + 1 })));
    setDirty(true);
  };
  const patch = (id: string, p: Partial<FAQItem>) => change(items.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const move = (id: string, dir: -1 | 1) => {
    const i = items.findIndex((f) => f.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  };

  const shown = items.filter((f) => filter === "all" || f.service === service || f.service === "general");

  async function save() {
    if (items.some((f) => !f.question.trim() || !f.answer.trim())) {
      return notify("error", "Every FAQ needs a question and an answer.");
    }
    setSaving(true);
    try {
      const cleaned = items.map((f, i) => ({ ...f, question: f.question.trim(), answer: f.answer.trim(), order: i + 1 }));
      if (await onSave(cleaned, "FAQs saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className={cn(card, "flex flex-wrap items-center justify-between gap-2")}>
        <div className="flex gap-2">
          {(["relevant", "all"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn("rounded-full px-3.5 py-1.5 text-xs font-bold", filter === f ? "bg-ink text-white" : "border border-border-soft text-ink-muted")}
            >
              {f === "relevant" ? relevantLabel : "All FAQs"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => change([...items, { id: generateId("faq"), service, question: "", answer: "", order: items.length + 1, visible: true }])}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add FAQ
        </button>
      </div>

      {shown.length === 0 && <p className="text-sm text-ink-muted">No FAQs here yet.</p>}
      {shown.map((f) => (
        <div key={f.id} className={cn(card, "space-y-3", !f.visible && "opacity-60")}>
          <div className="flex flex-wrap items-center gap-2">
            <select value={f.service} onChange={(e) => patch(f.id, { service: e.target.value as FAQItem["service"] })} className={cn(inputCls, "!w-auto")}>
              {FAQ_SERVICES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <div className="ml-auto flex items-center">
              <button type="button" aria-label="Move up" onClick={() => move(f.id, -1)} className="p-1.5 text-ink-muted"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" onClick={() => move(f.id, 1)} className="p-1.5 text-ink-muted"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label={f.visible ? "Hide" : "Show"} onClick={() => patch(f.id, { visible: !f.visible })} className="p-1.5 text-ink-muted">
                {f.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="Delete"
                onClick={async () => {
                  if (await confirmDelete({ title: "Delete this FAQ?", message: "It disappears from the site once you save." })) change(items.filter((x) => x.id !== f.id));
                }}
                className="p-1.5 text-red-600"
              ><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <div>
            <label className={labelCls}>Question</label>
            <input className={inputCls} value={f.question} onChange={(e) => patch(f.id, { question: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Answer</label>
            <textarea rows={3} className={inputCls} value={f.answer} onChange={(e) => patch(f.id, { answer: e.target.value })} />
          </div>
        </div>
      ))}
      <SaveBar dirty={dirty} saving={saving} onSave={save} label="Save FAQs" />
    </div>
  );
}

/** Hero text for every vehicle of one service (title, description, brand word, backdrop word). */
export function VehicleHeroPanel({
  vehicles,
  service,
  onChange,
  onSave,
  goTo,
}: {
  vehicles: Vehicle[];
  service: string;
  onChange: (next: Vehicle[]) => void;
  onSave: (next: Vehicle[], summary?: string) => Promise<boolean>;
  goTo: (tab: "fleet") => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const list = vehicles.filter((v) => v.service === service);

  const patch = (id: string, fn: (v: Vehicle) => Vehicle) => {
    onChange(vehicles.map((v) => (v.id === id ? fn(v) : v)));
    setDirty(true);
  };

  async function save() {
    setSaving(true);
    try {
      if (await onSave(vehicles, "Vehicle hero text saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className={cn(card, "space-y-4")}>
        <div>
          <h2 className="font-semibold">Hero text for each vehicle</h2>
          <p className="mt-1 text-xs text-ink-muted">
            The big title and the line under it change when visitors switch vehicles. Leave the title empty to show the vehicle name.
          </p>
        </div>
        {list.length === 0 && <p className="text-sm text-ink-muted">No vehicles for this service yet. Add one in Services or Our Fleet.</p>}
        {list.map((v) => (
          <div key={v.id} className="space-y-3 rounded-xl border border-border-soft p-3">
            <p className="text-sm font-bold">{v.name}</p>
            <TextField label="Hero title" value={v.heroHeadline ?? ""} onChange={(val) => patch(v.id, (x) => ({ ...x, heroHeadline: val }))} hint="Example: Arrive in Elegance." />
            <TextField label="Hero description (tagline)" multiline rows={2} value={v.tagline} onChange={(val) => patch(v.id, (x) => ({ ...x, tagline: val }))} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Small brand word above the title" value={v.manufacturer ?? ""} onChange={(val) => patch(v.id, (x) => ({ ...x, manufacturer: val }))} hint="Empty = first word of the vehicle name" />
              <TextField label="Big faded word behind the vehicle" value={v.backdropWord ?? ""} onChange={(val) => patch(v.id, (x) => ({ ...x, backdropWord: val }))} />
            </div>
          </div>
        ))}
        <p className="text-[11px] text-ink-muted">
          Photos, specs and prices live in{" "}
          <button type="button" onClick={() => goTo("fleet")} className="font-semibold underline">Our Fleet</button>.
        </p>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={save} label="Save hero text" />
    </div>
  );
}
