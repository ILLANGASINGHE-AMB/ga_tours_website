"use client";

import { useRef, useState } from "react";
import { ChevronDown, ImagePlus, Plus, Trash2, X } from "lucide-react";
import type { ServiceContent } from "@/types/cms";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function ServicesEditor({
  services,
  onChange,
  onSave,
}: {
  services: ServiceContent[];
  onChange: (next: ServiceContent[]) => void;
  onSave: (next: ServiceContent[], summary?: string) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const edit = (next: ServiceContent[]) => {
    onChange(next);
    setDirty(true);
  };

  const patch = (slug: string, fn: (s: ServiceContent) => ServiceContent) =>
    edit(services.map((s) => (s.slug === slug ? fn(s) : s)));

  function addService() {
    const title = newTitle.trim();
    if (!title) return notify("error", "Enter a service title first.");
    const used = new Set(services.map((s) => s.slug));
    let slug = slugify(title) || "service";
    for (let n = 2; used.has(slug); n++) slug = `${slugify(title)}-${n}`;

    const item: ServiceContent = {
      slug,
      title,
      shortTitle: title,
      badge: "Custom Service",
      summary: "",
      description: "",
      image: "",
      highlights: [],
      useCases: [],
      requirements: [],
      whatsappNumber: "+39 393 499 1100",
      ctaLabel: "Inquire on WhatsApp",
      href: `/services/${slug}`,
    };
    edit([...services, item]);
    setNewTitle("");
    setShowAdd(false);
    setExpanded(slug);
    notify("info", `Service "${title}" added. Fill in details & upload a photo, then Save services.`);
  }

  async function uploadServiceImage(slug: string, files: FileList | null) {
    if (!files?.length) return;
    setBusySlug(slug);
    try {
      const [url] = await uploadImages(files);
      patch(slug, (s) => ({ ...s, image: url }));
      notify("info", `Photo uploaded. Click "Save services" to apply.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusySlug(null);
    }
  }

  async function removeService(s: ServiceContent) {
    const ok = await confirmDelete({
      title: `Delete "${s.title}"?`,
      message: "This service will be removed from Supabase and the public website once saved.",
    });
    if (!ok) return;
    const next = services.filter((x) => x.slug !== s.slug);
    setSaving(true);
    try {
      if (await onSave(next, `Deleted service "${s.title}".`)) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    const bad = services.find((s) => !s.title.trim());
    if (bad) return notify("error", "Every service needs a title.");
    const cleaned = services.map((s) => ({
      ...s,
      title: s.title.trim(),
      shortTitle: (s.shortTitle || s.title).trim(),
      href: s.href?.startsWith("/") ? s.href : `/${s.slug}`,
    }));
    setSaving(true);
    try {
      if (await onSave(cleaned, "Services saved and live.")) setDirty(false);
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
              Services Management
            </h1>
            <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
              Add, edit, or delete services stored in Supabase (`public.services`).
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
            {saving ? "Saving…" : dirty ? <>Save services •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save services"}
          </button>
        </div>

        <div className="rounded-2xl border border-dashed border-border-soft bg-white">
          <button
            type="button"
            onClick={() => setShowAdd((o) => !o)}
            aria-expanded={showAdd}
            className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4" /> Add new service</span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div className={cn("flex flex-wrap items-end gap-3 p-4 pt-2 lg:flex lg:pt-4", showAdd ? "flex" : "hidden lg:flex")}>
            <div className="min-w-[220px] flex-1">
              <label className={cn(label, "hidden lg:block")}>New service title</label>
              <input
                className={cn(input, "py-2")}
                value={newTitle}
                placeholder="e.g. Airport Transfers"
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addService()}
              />
            </div>
            <button
              type="button"
              onClick={addService}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-forest"
            >
              <Plus className="h-3.5 w-3.5" /> Add Service
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {services.map((s) => (
          <ServiceCard
            key={s.slug}
            s={s}
            open={expanded === s.slug}
            busy={busySlug === s.slug}
            onToggle={() => setExpanded(expanded === s.slug ? null : s.slug)}
            onPatch={(fn) => patch(s.slug, fn)}
            onUploadImage={(f) => uploadServiceImage(s.slug, f)}
            onDelete={() => removeService(s)}
          />
        ))}
        {services.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border-soft bg-white p-10 text-center text-sm text-ink-muted">
            No services found. Add a service above to get started.
          </div>
        )}
      </div>
    </div>
  );
}

function ServiceCard({
  s, open, busy, onToggle, onPatch, onUploadImage, onDelete,
}: {
  s: ServiceContent;
  open: boolean;
  busy: boolean;
  onToggle: () => void;
  onPatch: (fn: (s: ServiceContent) => ServiceContent) => void;
  onUploadImage: (f: FileList | null) => void;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm">
      <div className="flex gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
          {s.image ? (
            <img src={s.image} alt={s.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">No photo</div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            className={cn(input, "font-bold")}
            value={s.title}
            placeholder="Service title"
            onChange={(e) => onPatch((x) => ({ ...x, title: e.target.value }))}
          />
          <div className="flex gap-2">
            <input
              className={cn(input, "w-1/2 !py-1 text-xs")}
              value={s.badge}
              placeholder="Badge"
              onChange={(e) => onPatch((x) => ({ ...x, badge: e.target.value }))}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" /> {busy ? "Uploading…" : s.image ? "Replace" : "Upload"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                onUploadImage(e.target.files);
                e.target.value = "";
              }}
            />
            {s.image && (
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => onPatch((x) => ({ ...x, image: "" }))}
                className="rounded-full p-1 text-red-600 hover:bg-red-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <textarea
        rows={2}
        className={cn(input, "mt-3 text-xs text-ink-muted")}
        value={s.summary}
        placeholder="Short summary"
        onChange={(e) => onPatch((x) => ({ ...x, summary: e.target.value }))}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggle}
          className="rounded-full border border-border-soft px-3 py-1 text-[11px] font-semibold hover:bg-surface-alt"
        >
          {open ? "Hide details" : "More details"}
        </button>
        <span className="text-[11px] text-ink-muted">{s.href}</span>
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>Short title (menu)</label>
              <input className={input} value={s.shortTitle} onChange={(e) => onPatch((x) => ({ ...x, shortTitle: e.target.value }))} />
            </div>
            <div>
              <label className={label}>WhatsApp number</label>
              <input className={input} value={s.whatsappNumber} onChange={(e) => onPatch((x) => ({ ...x, whatsappNumber: e.target.value }))} />
            </div>
            <div>
              <label className={label}>CTA button label</label>
              <input className={input} value={s.ctaLabel} onChange={(e) => onPatch((x) => ({ ...x, ctaLabel: e.target.value }))} />
            </div>
            <div>
              <label className={label}>Page URL path</label>
              <input className={input} value={s.href} onChange={(e) => onPatch((x) => ({ ...x, href: e.target.value }))} />
            </div>
          </div>

          <div>
            <label className={label}>Full description</label>
            <textarea rows={4} className={input} value={s.description} onChange={(e) => onPatch((x) => ({ ...x, description: e.target.value }))} />
          </div>

          <div>
            <label className={label}>Highlights (one per line)</label>
            <textarea
              rows={3}
              className={input}
              value={s.highlights.join("\n")}
              onChange={(e) => onPatch((x) => ({ ...x, highlights: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))}
            />
          </div>

          <div>
            <label className={label}>Use cases (one per line)</label>
            <textarea
              rows={3}
              className={input}
              value={s.useCases.join("\n")}
              onChange={(e) => onPatch((x) => ({ ...x, useCases: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))}
            />
          </div>

          <div>
            <label className={label}>Requirements (optional, one per line)</label>
            <textarea
              rows={3}
              className={input}
              value={(s.requirements || []).join("\n")}
              onChange={(e) => onPatch((x) => ({ ...x, requirements: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) }))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
