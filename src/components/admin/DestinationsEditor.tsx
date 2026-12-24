"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Plus, Trash2, X } from "lucide-react";
import type { DestinationEntry } from "@/types/cms";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function DestinationsEditor({
  destinations,
  exploreHeading,
  exploreViewAllLabel,
  onSaveHeader,
  onChange,
  onSave,
}: {
  destinations: DestinationEntry[];
  exploreHeading: string;
  exploreViewAllLabel: string;
  onSaveHeader: (cfg: { heading: string; viewAllLabel: string }) => Promise<boolean>;
  onChange: (next: DestinationEntry[]) => void;
  onSave: (next: DestinationEntry[], summary?: string) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [heading, setHeading] = useState(exploreHeading);
  const [viewAllLabel, setViewAllLabel] = useState(exploreViewAllLabel);
  const [headerDirty, setHeaderDirty] = useState(false);
  const [savingHeader, setSavingHeader] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newArea, setNewArea] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const moveDestination = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= destinations.length) return;
    const next = [...destinations];
    [next[idx], next[target]] = [next[target], next[idx]];
    edit(next);
  };

  async function saveHeader() {
    const cleanHeading = heading.trim();
    if (!cleanHeading) return notify("error", "Section heading cannot be empty.");
    setSavingHeader(true);
    try {
      if (await onSaveHeader({ heading: cleanHeading, viewAllLabel: viewAllLabel.trim() || "View All" })) {
        setHeaderDirty(false);
      }
    } finally {
      setSavingHeader(false);
    }
  }

  const edit = (next: DestinationEntry[]) => {
    onChange(next);
    setDirty(true);
  };

  const patch = (slug: string, fn: (d: DestinationEntry) => DestinationEntry) =>
    edit(destinations.map((d) => (d.slug === slug ? fn(d) : d)));

  function addDestination() {
    const name = newName.trim();
    if (!name) return notify("error", "Enter a destination name first.");
    const used = new Set(destinations.map((d) => d.slug));
    let slug = slugify(name) || "destination";
    for (let n = 2; used.has(slug); n++) slug = `${slugify(name)}-${n}`;

    const item: DestinationEntry = {
      slug,
      name,
      area: newArea.trim() || "Sri Lanka",
      description: "",
      highlights: [],
      nearby: [],
      image: "",
      heroImage: "",
    };
    edit([...destinations, item]);
    setNewName("");
    setNewArea("");
    setShowAdd(false);
    setExpanded(slug);
    notify("info", `Destination "${name}" added. Upload photos and save.`);
  }

  async function uploadField(slug: string, field: "image" | "heroImage", files: FileList | null) {
    if (!files?.length) return;
    const key = `${slug}:${field}`;
    setBusyKey(key);
    try {
      const [url] = await uploadImages(files);
      patch(slug, (d) => ({
        ...d,
        [field]: url,
        ...(field === "image" && !d.heroImage ? { heroImage: url } : {}),
      }));
      notify("info", `Photo uploaded. Click "Save destinations" to apply.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeDestination(d: DestinationEntry) {
    const ok = await confirmDelete({
      title: `Delete "${d.name}"?`,
      message: "This destination will be removed from Supabase and the public website once saved.",
    });
    if (!ok) return;
    const next = destinations.filter((x) => x.slug !== d.slug);
    setSaving(true);
    try {
      if (await onSave(next, `Deleted destination "${d.name}".`)) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    const bad = destinations.find((d) => !d.name.trim());
    if (bad) return notify("error", "Every destination needs a name.");
    const cleaned = destinations.map((d) => ({
      ...d,
      name: d.name.trim(),
      area: d.area.trim(),
      heroImage: d.heroImage || d.image || "",
    }));
    setSaving(true);
    try {
      if (await onSave(cleaned, "Destinations saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="max-lg:contents lg:sticky lg:top-0 lg:z-30 lg:-mx-8 lg:-mt-8 lg:space-y-3 lg:border-b lg:border-border-soft lg:bg-surface lg:px-8 lg:pb-4 lg:pt-8">
        <div className="flex items-center justify-between gap-3 max-lg:sticky max-lg:top-[var(--bar,2.75rem)] max-lg:z-30 max-lg:-mx-5 max-lg:-mt-5 max-lg:border-b max-lg:border-border-soft max-lg:bg-surface/95 max-lg:px-4 max-lg:py-2 max-lg:backdrop-blur sm:max-lg:-mx-8 sm:max-lg:px-8">
          <div className="min-w-0">
            <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">
              Explore Sri Lanka &amp; Destinations
            </h1>
            <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
              Edit the homepage &ldquo;Explore Sri Lanka&rdquo; heading, button, and destination cards shared by Home, /destinations, and /tourism.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 lg:px-5 lg:py-2.5",
              dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light"
            )}
          >
            {saving ? "Saving…" : dirty ? <>Save destinations •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save destinations"}
          </button>
        </div>

        <div className="rounded-2xl border border-dashed border-border-soft bg-white">
          <button
            type="button"
            onClick={() => setShowAdd((o) => !o)}
            aria-expanded={showAdd}
            className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4" /> Add new destination</span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div className={cn("grid grid-cols-1 gap-2.5 p-4 pt-2 sm:grid-cols-[1fr_1fr_auto] lg:pt-4", showAdd ? "grid" : "hidden lg:grid")}>
            <input
              className={cn(input, "py-2")}
              value={newName}
              placeholder="Destination name, e.g. Bentota Beach"
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addDestination()}
            />
            <input
              className={cn(input, "py-2")}
              value={newArea}
              placeholder="Region / Area, e.g. Galle"
              onChange={(e) => setNewArea(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addDestination()}
            />
            <button
              type="button"
              onClick={addDestination}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-forest"
            >
              <Plus className="h-3.5 w-3.5" /> Add Destination
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Homepage Section Heading &amp; Button
            </h2>
            <p className="text-xs text-ink-muted">
              Stored in Supabase (<code>public.explore_section</code>) and displayed above the cards on the Home page.
            </p>
          </div>
          <button
            type="button"
            disabled={savingHeader}
            onClick={saveHeader}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50",
              headerDirty ? "bg-accent-dark" : "bg-ink hover:bg-forest"
            )}
          >
            {savingHeader ? "Saving…" : headerDirty ? "Save section •" : "Save section"}
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>Section Heading</label>
            <input
              className={input}
              value={heading}
              placeholder="Explore Sri Lanka"
              onChange={(e) => {
                setHeading(e.target.value);
                setHeaderDirty(true);
              }}
            />
          </div>
          <div>
            <label className={label}>&ldquo;View All&rdquo; Button Label</label>
            <input
              className={input}
              value={viewAllLabel}
              placeholder="View All"
              onChange={(e) => {
                setViewAllLabel(e.target.value);
                setHeaderDirty(true);
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {destinations.map((d, idx) => (
          <DestinationCard
            key={d.slug}
            d={d}
            canUp={idx > 0}
            canDown={idx < destinations.length - 1}
            open={expanded === d.slug}
            busyCard={busyKey === `${d.slug}:image`}
            busyHero={busyKey === `${d.slug}:heroImage`}
            onMoveUp={() => moveDestination(idx, -1)}
            onMoveDown={() => moveDestination(idx, 1)}
            onToggle={() => setExpanded(expanded === d.slug ? null : d.slug)}
            onPatch={(fn) => patch(d.slug, fn)}
            onUploadCard={(f) => uploadField(d.slug, "image", f)}
            onUploadHero={(f) => uploadField(d.slug, "heroImage", f)}
            onDelete={() => removeDestination(d)}
          />
        ))}
        {destinations.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border-soft bg-white p-10 text-center text-sm text-ink-muted">
            No destinations found. Add one above to get started.
          </div>
        )}
      </div>
    </div>
  );
}

function DestinationCard({
  d, canUp, canDown, open, busyCard, busyHero, onMoveUp, onMoveDown, onToggle, onPatch, onUploadCard, onUploadHero, onDelete,
}: {
  d: DestinationEntry;
  canUp: boolean;
  canDown: boolean;
  open: boolean;
  busyCard: boolean;
  busyHero: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggle: () => void;
  onPatch: (fn: (d: DestinationEntry) => DestinationEntry) => void;
  onUploadCard: (f: FileList | null) => void;
  onUploadHero: (f: FileList | null) => void;
  onDelete: () => void;
}) {
  const cardRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm">
      <div className="flex gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
          {d.image ? (
            <img src={d.image} alt={d.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">No photo</div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            className={cn(input, "font-bold")}
            value={d.name}
            placeholder="Destination name"
            onChange={(e) => onPatch((x) => ({ ...x, name: e.target.value }))}
          />
          <div className="flex gap-2">
            <input
              className={cn(input, "flex-1 !py-1 text-xs")}
              value={d.area}
              placeholder="Area / Region"
              onChange={(e) => onPatch((x) => ({ ...x, area: e.target.value }))}
            />
            <button
              type="button"
              disabled={busyCard}
              onClick={() => cardRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" /> {busyCard ? "Uploading…" : d.image ? "Replace" : "Upload"}
            </button>
            <input
              ref={cardRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                onUploadCard(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      <textarea
        rows={2}
        className={cn(input, "mt-3 text-xs text-ink-muted")}
        value={d.description}
        placeholder="Description"
        onChange={(e) => onPatch((x) => ({ ...x, description: e.target.value }))}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!canUp}
          onClick={onMoveUp}
          aria-label="Move destination up"
          className="rounded-lg border border-border-soft bg-white p-1.5 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={!canDown}
          onClick={onMoveDown}
          aria-label="Move destination down"
          className="rounded-lg border border-border-soft bg-white p-1.5 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="rounded-full border border-border-soft px-3 py-1 text-[11px] font-semibold hover:bg-surface-alt"
        >
          {open ? "Hide details" : "More details"}
        </button>
        <span className="text-[11px] text-ink-muted">/destinations/{d.slug}</span>
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-3 border-t border-border-soft pt-4">
          <div className="rounded-xl border border-dashed border-border-soft bg-surface/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className={label}>Hero Banner Photo (detail page)</span>
                <p className="text-[10px] text-ink-muted">Optional wide banner photo shown on /destinations/{d.slug}.</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyHero}
                  onClick={() => heroRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
                >
                  <ImagePlus className="h-3.5 w-3.5" /> {busyHero ? "Uploading…" : d.heroImage ? "Replace hero" : "Upload hero"}
                </button>
                {d.heroImage && (
                  <button
                    type="button"
                    aria-label="Clear hero photo"
                    onClick={() => onPatch((x) => ({ ...x, heroImage: "" }))}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <X className="h-3 w-3" /> Clear
                  </button>
                )}
              </div>
              <input
                ref={heroRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(e) => {
                  onUploadHero(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {d.heroImage && (
              <img src={d.heroImage} alt={`${d.name} hero banner`} className="mt-2 h-24 w-full rounded-lg object-cover" />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>Highlights (one per line)</label>
              <textarea
                rows={3}
                className={input}
                value={d.highlights.join("\n")}
                onChange={(e) => onPatch((x) => ({ ...x, highlights: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))}
              />
            </div>
            <div>
              <label className={label}>Nearby attractions (one per line)</label>
              <textarea
                rows={3}
                className={input}
                value={d.nearby.join("\n")}
                onChange={(e) => onPatch((x) => ({ ...x, nearby: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
