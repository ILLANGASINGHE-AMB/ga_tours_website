"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { FAQItem, Vehicle } from "@/types/cms";
import { DEFAULT_TOURISM_PAGE, type TourismPageContent } from "@/lib/tourismPage";
import { cn, generateId } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { TextField, inputCls, labelCls } from "@/components/admin/shared";

type SubTab = "hero" | "cards" | "destinations" | "texts" | "form" | "detail" | "access" | "faqs";

const SUB_TABS: { id: SubTab; label: string; hint: string }[] = [
  { id: "hero", label: "Hero & Vehicles", hint: "Top banner: vehicle title, description and button" },
  { id: "cards", label: "Journey Cards", hint: "“Your Journey, Your Way” cards" },
  { id: "destinations", label: "Destinations & Highlights", hint: "Destination rail and highlight cards" },
  { id: "texts", label: "Headings & Texts", hint: "Section headings, notices, success messages" },
  { id: "form", label: "Inquiry Form", hint: "Form labels, placeholders and buttons" },
  { id: "detail", label: "Vehicle Page", hint: "Wording on each /tourism/<vehicle> page" },
  { id: "access", label: "Screen Reader", hint: "Hidden labels read aloud by screen readers" },
  { id: "faqs", label: "FAQs", hint: "Questions at the bottom of the page" },
];

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";

function SaveBar({ dirty, saving, onSave, label }: { dirty: boolean; saving: boolean; onSave: () => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-white p-3 sm:p-4">
      <p className="text-xs text-ink-muted">{dirty ? "You have unsaved changes." : "All changes saved."}</p>
      <button
        type="button"
        disabled={saving || !dirty}
        onClick={onSave}
        className={cn("shrink-0 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50", dirty ? "bg-accent-dark" : "bg-forest")}
      >
        {saving ? "Saving…" : label}
      </button>
    </div>
  );
}

export function TourismPageEditor({
  content,
  vehicles,
  faqs,
  cardsPanel,
  onSaveContent,
  onChangeVehicles,
  onSaveVehicles,
  onSaveFaqs,
  goTo,
}: {
  content: TourismPageContent;
  vehicles: Vehicle[];
  faqs: FAQItem[];
  /** The existing Tourism Cards editor, rendered inside the "Journey Cards" tab. */
  cardsPanel: ReactNode;
  onSaveContent: (next: TourismPageContent, summary?: string) => Promise<boolean>;
  onChangeVehicles: (next: Vehicle[]) => void;
  onSaveVehicles: (next: Vehicle[], summary?: string) => Promise<boolean>;
  onSaveFaqs: (next: FAQItem[], summary?: string) => Promise<boolean>;
  goTo: (tab: "services" | "destinations" | "fleet") => void;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [sub, setSub] = useState<SubTab>("hero");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-xl font-semibold leading-tight text-ink lg:text-3xl">Tourism Page</h1>
        <p className="mt-1 text-xs text-ink-muted lg:text-sm">
          Everything on <span className="font-semibold">/tourism</span>, in the same order as the page.{" "}
          <a href="/tourism" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink underline">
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

      {sub === "hero" && <HeroPanel content={content} vehicles={vehicles} onSaveContent={onSaveContent} onChangeVehicles={onChangeVehicles} onSaveVehicles={onSaveVehicles} goTo={goTo} />}
      {sub === "cards" && cardsPanel}
      {sub === "destinations" && (
        <div className="space-y-4">
          <TextsPanel
            key="dest"
            content={content}
            onSave={onSaveContent}
            title="Destination rail"
            fields={[
              { key: "destinationsHeading", label: "Section heading" },
              { key: "destinationCtaLabel", label: "Button on each destination" },
            ]}
          />
          <div className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">Edit the destinations themselves</h2>
            <p className="text-xs text-ink-muted">
              Destination names, photos and descriptions are shared with the homepage “Explore Sri Lanka” section, so they are edited in one place.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => goTo("destinations")} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white">Open Explore Sri Lanka</button>
              <button type="button" onClick={() => goTo("services")} className="rounded-lg border border-border-soft px-4 py-2 text-xs font-bold">Edit highlight cards (Services → Tourism)</button>
            </div>
          </div>
        </div>
      )}
      {sub === "texts" && (
        <div className="space-y-4">
          <TextsPanel
            key="texts"
            content={content}
            onSave={onSaveContent}
            title="Section headings"
            fields={[
              { key: "servicesHeading", label: "Journey cards heading" },
              { key: "inquiryHeading", label: "Inquiry section heading" },
              { key: "faqHeading", label: "FAQ heading" },
            ]}
          />
          <TextsPanel
            key="notice"
            content={content}
            onSave={onSaveContent}
            title="Quotation notice (beside the form)"
            fields={[
              { key: "quoteNoticeTitle", label: "Bold title" },
              { key: "quoteNoticeText", label: "Notice text", multiline: true },
            ]}
          />
          <TextsPanel
            key="message"
            content={content}
            onSave={onSaveContent}
            title="WhatsApp message wording"
            grid
            fields={[
              { key: "referenceLabel", label: "“Reference” word on the success screen" },
              { key: "referencePrefix", label: "Reference code prefix (e.g. GAT-TUR)" },
              { key: "msgReferenceLabel", label: "Reference line" },
              { key: "msgVehicleLabel", label: "Vehicle line" },
              { key: "msgTripTypeLabel", label: "Trip type line" },
              { key: "msgPassengersLabel", label: "Passengers line" },
              { key: "msgPickupLabel", label: "Pickup line" },
              { key: "msgDestinationLabel", label: "Destination line" },
              { key: "msgStartDateLabel", label: "Start date line" },
              { key: "msgEndDateLabel", label: "End date line" },
              { key: "msgNameLabel", label: "Name line" },
              { key: "msgPhoneLabel", label: "Phone line" },
              { key: "msgEmailLabel", label: "Email line" },
              { key: "msgNotesLabel", label: "Notes line" },
            ]}
          />
          <TextsPanel
            key="success"
            content={content}
            onSave={onSaveContent}
            title="After the visitor submits the form"
            fields={[
              { key: "successTitle", label: "Title" },
              { key: "successText", label: "Message", multiline: true },
              { key: "successNotice", label: "Small notice under the vehicle photo", multiline: true },
              { key: "whatsappButtonLabel", label: "WhatsApp button label" },
              { key: "whatsappGreeting", label: "First line of the WhatsApp message", multiline: true },
            ]}
          />
        </div>
      )}
      {sub === "form" && (
        <TextsPanel
          key="form"
          content={content}
          onSave={onSaveContent}
          title="Inquiry form labels"
          grid
          fields={[
            { key: "vehicleLabel", label: "Vehicle picker label" },
            { key: "nameLabel", label: "Name label" },
            { key: "namePlaceholder", label: "Name placeholder" },
            { key: "phoneLabel", label: "Phone label" },
            { key: "phonePlaceholder", label: "Phone placeholder" },
            { key: "emailLabel", label: "Email label" },
            { key: "emailPlaceholder", label: "Email placeholder" },
            { key: "tripTypeLabel", label: "Trip type label" },
            { key: "passengersLabel", label: "Passengers label" },
            { key: "passengersPlaceholder", label: "Passengers placeholder" },
            { key: "pickupLabel", label: "Pickup label" },
            { key: "pickupPlaceholder", label: "Pickup placeholder" },
            { key: "routeLabel", label: "Route label" },
            { key: "routePlaceholder", label: "Route placeholder" },
            { key: "travelDateLabel", label: "Travel date label" },
            { key: "returnDateLabel", label: "Return date label" },
            { key: "notesLabel", label: "Notes label" },
            { key: "notesPlaceholder", label: "Notes placeholder" },
            { key: "submitLabel", label: "Submit button" },
            { key: "submittingLabel", label: "Submit button while sending" },
            { key: "requiredError", label: "Error when name/phone is missing" },
          ]}
        />
      )}
      {sub === "detail" && (
        <div className="space-y-4">
          <TextsPanel
            key="detail"
            content={content}
            onSave={onSaveContent}
            title="Wording on each vehicle page (/tourism/<vehicle>)"
            grid
            fields={[
            { key: "vdBackLabel", label: "“Back” link" },
            { key: "vdCtaLabel", label: "Main button" },
            { key: "vdWhatsappLabel", label: "WhatsApp button" },
            { key: "vdWhatsappMessage", label: "WhatsApp message ({company} and {vehicle} are filled in automatically)", multiline: true },
            { key: "vdNoPriceLabel", label: "Text when there is no starting price" },
            { key: "vdDetailsAria", label: "Details section (screen reader)" },
            { key: "vdSpecsHeading", label: "Specifications heading" },
            { key: "vdFeaturesHeading", label: "Features heading" },
            { key: "vdAboutHeading", label: "About heading" },
            { key: "vdRelatedHeading", label: "“More vehicles” heading" },
            { key: "vdSpecCapacity", label: "Spec: capacity" },
            { key: "vdSpecTransmission", label: "Spec: transmission" },
            { key: "vdSpecFuel", label: "Spec: fuel" },
            { key: "vdSpecColor", label: "Spec: color" },
            { key: "vdSpecLuggage", label: "Spec: luggage" },
            { key: "vdSpecAc", label: "Spec: air conditioning" },
            { key: "vdSpecDriver", label: "Spec: driver option" },
            { key: "vdSpecYear", label: "Spec: model year" },
            { key: "vdNotFoundTitle", label: "“Not found” title" },
            { key: "vdNotFoundText", label: "“Not found” message", multiline: true },
            { key: "vdNotFoundButton", label: "“Not found” button" },
            ]}
          />
        </div>
      )}
      {sub === "access" && (
        <div className="space-y-4">
          <TextsPanel
            key="access"
            content={content}
            onSave={onSaveContent}
            title="Screen-reader labels (not visible on screen)"
            grid
            fields={[
            { key: "ariaShowcase", label: "Hero section" },
            { key: "ariaPrev", label: "Previous-vehicle button" },
            { key: "ariaNext", label: "Next-vehicle button" },
            { key: "ariaChoose", label: "Vehicle switcher" },
            { key: "ariaHighlights", label: "Highlight cards section" },
            { key: "ariaScrollLeft", label: "Destination rail: left arrow" },
            { key: "ariaScrollRight", label: "Destination rail: right arrow" },
            ]}
          />
        </div>
      )}
      {sub === "faqs" && <FaqPanel faqs={faqs} onSave={onSaveFaqs} notify={notify} confirmDelete={confirmDelete} />}
    </div>
  );
}

/* ---------- Hero & vehicles ---------- */

function HeroPanel({
  content,
  vehicles,
  onSaveContent,
  onChangeVehicles,
  onSaveVehicles,
  goTo,
}: {
  content: TourismPageContent;
  vehicles: Vehicle[];
  onSaveContent: (next: TourismPageContent, summary?: string) => Promise<boolean>;
  onChangeVehicles: (next: Vehicle[]) => void;
  onSaveVehicles: (next: Vehicle[], summary?: string) => Promise<boolean>;
  goTo: (tab: "fleet") => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const tourism = vehicles.filter((v) => v.service === "tourism");

  const patch = (id: string, fn: (v: Vehicle) => Vehicle) => {
    onChangeVehicles(vehicles.map((v) => (v.id === id ? fn(v) : v)));
    setDirty(true);
  };

  async function save() {
    setSaving(true);
    try {
      if (await onSaveVehicles(vehicles, "Tourism hero text saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <TextsPanel
        key="hero-cta"
        content={content}
        onSave={onSaveContent}
        title="Hero button"
        fields={[{ key: "heroCtaLabel", label: "Button label" }]}
      />
      <div className={cn(card, "space-y-4")}>
        <div>
          <h2 className="font-semibold">Hero text for each tourism vehicle</h2>
          <p className="mt-1 text-xs text-ink-muted">
            The big title and the line under it change when visitors switch vehicles. Leave the title empty to show the vehicle name.
          </p>
        </div>
        {tourism.length === 0 && <p className="text-sm text-ink-muted">No tourism vehicles yet. Add one in Services → Tourism.</p>}
        {tourism.map((v) => (
          <div key={v.id} className="space-y-3 rounded-xl border border-border-soft p-3">
            <p className="text-sm font-bold">{v.name}</p>
            <TextField label="Hero title" value={v.heroHeadline ?? ""} onChange={(val) => patch(v.id, (x) => ({ ...x, heroHeadline: val }))} hint="Example: Explore Sri Lanka Together" />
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

/* ---------- Generic text-field group saved into tourism_page ---------- */

function TextsPanel({
  content,
  onSave,
  title,
  fields,
  grid = false,
}: {
  content: TourismPageContent;
  onSave: (next: TourismPageContent, summary?: string) => Promise<boolean>;
  title: string;
  fields: { key: keyof TourismPageContent; label: string; multiline?: boolean }[];
  grid?: boolean;
}) {
  const { notify } = useAdminUi();
  const [values, setValues] = useState<TourismPageContent>(content);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    // Empty fields fall back to the standard wording instead of leaving a blank on the page.
    const next = { ...values };
    for (const f of fields) if (!next[f.key].trim()) next[f.key] = DEFAULT_TOURISM_PAGE[f.key];
    setSaving(true);
    try {
      if (await onSave(next, `Tourism page: ${title} saved and live.`)) {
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
              {values[f.key] !== DEFAULT_TOURISM_PAGE[f.key] && (
                <button
                  type="button"
                  onClick={() => {
                    setValues({ ...values, [f.key]: DEFAULT_TOURISM_PAGE[f.key] });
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

/* ---------- FAQs ---------- */

const FAQ_SERVICES: { value: string; label: string }[] = [
  { value: "general", label: "All pages (general)" },
  { value: "tourism", label: "Tourism" },
  { value: "rent-a-car", label: "Rent a Car" },
  { value: "wedding-and-events", label: "Weddings & Events" },
];

function FaqPanel({
  faqs,
  onSave,
  notify,
  confirmDelete,
}: {
  faqs: FAQItem[];
  onSave: (next: FAQItem[], summary?: string) => Promise<boolean>;
  notify: ReturnType<typeof useAdminUi>["notify"];
  confirmDelete: ReturnType<typeof useAdminUi>["confirmDelete"];
}) {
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

  const shown = items.filter((f) => filter === "all" || f.service === "tourism" || f.service === "general");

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
              {f === "relevant" ? "Shown on /tourism" : "All FAQs"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => change([...items, { id: generateId("faq"), service: "tourism", question: "", answer: "", order: items.length + 1, visible: true }])}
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
