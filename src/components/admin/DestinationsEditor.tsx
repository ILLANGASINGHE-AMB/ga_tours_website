"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ImagePlus,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { DestinationEntry } from "@/types/cms";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function getEffectiveGallery(d: DestinationEntry): string[] {
  if (Array.isArray(d.galleryImages) && d.galleryImages.length > 0) {
    return d.galleryImages;
  }
  const initial: string[] = [];
  if (d.image) initial.push(d.image);
  if (d.heroImage && d.heroImage !== d.image) initial.push(d.heroImage);
  return initial;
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
  const [expanded, setExpanded] = useState<string | null>(destinations[0]?.slug ?? null);
  const [newName, setNewName] = useState("");
  const [newArea, setNewArea] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const edit = (next: DestinationEntry[]) => {
    onChange(next);
    setDirty(true);
  };

  const patch = (slug: string, fn: (d: DestinationEntry) => DestinationEntry) =>
    edit(destinations.map((d) => (d.slug === slug ? fn(d) : d)));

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
      if (
        await onSaveHeader({
          heading: cleanHeading,
          viewAllLabel: viewAllLabel.trim() || "View All",
        })
      ) {
        setHeaderDirty(false);
      }
    } finally {
      setSavingHeader(false);
    }
  }

  async function addDestination() {
    const name = newName.trim();
    if (!name) return notify("error", "Enter a destination name first.");
    const used = new Set(destinations.map((d) => d.slug));
    const base = slugify(name) || "destination";
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;

    const item: DestinationEntry = {
      slug,
      name,
      area: newArea.trim() || "Sri Lanka",
      description: "",
      highlights: [],
      nearby: [],
      image: "",
      heroImage: "",
      galleryImages: [],
    };
    const next = [...destinations, item];
    setSaving(true);
    try {
      const ok = await onSave(next, `Added destination "${name}" to Supabase.`);
      if (ok) {
        setNewName("");
        setNewArea("");
        setShowAdd(false);
        setExpanded(slug);
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadCover(slug: string, files: FileList | null) {
    if (!files?.length) return;
    const key = `${slug}:image`;
    setBusyKey(key);
    try {
      const [url] = await uploadImages(files);
      patch(slug, (d) => {
        const gallery = getEffectiveGallery(d);
        const nextGallery = gallery.includes(url) ? gallery : [url, ...gallery].slice(0, 12);
        return {
          ...d,
          image: url,
          heroImage: d.heroImage || url,
          galleryImages: nextGallery,
        };
      });
      notify("info", 'Main photo uploaded. Click "Save destinations" to apply.');
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function uploadHero(slug: string, files: FileList | null) {
    if (!files?.length) return;
    const key = `${slug}:heroImage`;
    setBusyKey(key);
    try {
      const [url] = await uploadImages(files);
      patch(slug, (d) => ({ ...d, heroImage: url }));
      notify("info", 'Hero banner uploaded. Click "Save destinations" to apply.');
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function addGalleryPhotos(slug: string, files: FileList | null) {
    if (!files?.length) return;
    const key = `${slug}:gallery`;
    setBusyKey(key);
    try {
      const urls = await uploadImages(files);
      patch(slug, (d) => {
        const existing = getEffectiveGallery(d);
        const merged = [...existing, ...urls.filter((u) => !existing.includes(u))].slice(0, 12);
        const mainImg = d.image || merged[0] || "";
        return {
          ...d,
          image: mainImg,
          heroImage: d.heroImage || mainImg,
          galleryImages: merged,
        };
      });
      notify("info", `${urls.length} photo(s) uploaded. Click "Save destinations" to publish.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeDestination(d: DestinationEntry) {
    const ok = await confirmDelete({
      title: `Delete "${d.name}"?`,
      message: "This destination will be removed from Supabase and the public website.",
    });
    if (!ok) return;
    const next = destinations.filter((x) => x.slug !== d.slug);
    setSaving(true);
    try {
      if (await onSave(next, `Deleted destination "${d.name}".`)) {
        setDirty(false);
        if (expanded === d.slug) setExpanded(next[0]?.slug ?? null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    const bad = destinations.find((d) => !d.name.trim());
    if (bad) return notify("error", "Every destination needs a name.");
    const cleaned = destinations.map((d) => {
      const gallery = getEffectiveGallery(d).filter(Boolean).slice(0, 12);
      const mainImg = d.image || gallery[0] || "";
      const finalGallery =
        mainImg && !gallery.includes(mainImg) ? [mainImg, ...gallery].slice(0, 12) : gallery;
      return {
        ...d,
        name: d.name.trim(),
        area: d.area.trim(),
        description: d.description.trim(),
        image: mainImg,
        heroImage: d.heroImage || mainImg,
        galleryImages: finalGallery,
        highlights: (d.highlights || []).map((x) => x.trim()).filter(Boolean),
        nearby: (d.nearby || []).map((x) => x.trim()).filter(Boolean),
      };
    });
    setSaving(true);
    try {
      if (await onSave(cleaned, "Destinations saved and live in Supabase.")) setDirty(false);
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
              Add, edit, reorder, or delete destinations, gallery photos, highlights, and nearby attractions stored in Supabase.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 lg:px-5 lg:py-2.5",
              dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light",
            )}
          >
            {saving
              ? "Saving…"
              : dirty
                ? (
                  <>
                    Save destinations •<span className="hidden lg:inline"> (unsaved changes)</span>
                  </>
                )
                : "Save destinations"}
          </button>
        </div>

        <div className="rounded-2xl border border-dashed border-border-soft bg-white">
          <button
            type="button"
            onClick={() => setShowAdd((o) => !o)}
            aria-expanded={showAdd}
            className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Plus className="h-4 w-4" /> Add new destination
            </span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div
            className={cn(
              "grid grid-cols-1 gap-2.5 p-4 pt-2 sm:grid-cols-[1fr_1fr_auto] lg:pt-4",
              showAdd ? "grid" : "hidden lg:grid",
            )}
          >
            <input
              className={cn(input, "py-2")}
              value={newName}
              placeholder="Destination name, e.g. Bentota Beach"
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addDestination();
                }
              }}
            />
            <input
              className={cn(input, "py-2")}
              value={newArea}
              placeholder="Region / Area, e.g. Galle"
              onChange={(e) => setNewArea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addDestination();
                }
              }}
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void addDestination()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-forest disabled:opacity-50"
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
            onClick={() => void saveHeader()}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50",
              headerDirty ? "bg-accent-dark" : "bg-ink hover:bg-forest",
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
            busyGallery={busyKey === `${d.slug}:gallery`}
            onMoveUp={() => moveDestination(idx, -1)}
            onMoveDown={() => moveDestination(idx, 1)}
            onToggle={() => setExpanded(expanded === d.slug ? null : d.slug)}
            onPatch={(fn) => patch(d.slug, fn)}
            onUploadCard={(f) => void uploadCover(d.slug, f)}
            onUploadHero={(f) => void uploadHero(d.slug, f)}
            onAddGallery={(f) => void addGalleryPhotos(d.slug, f)}
            onRemoveGalleryPhoto={async (url) => {
              const ok = await confirmDelete({
                title: "Delete this destination photo?",
                message: `It will be removed from "${d.name}" once you click Save destinations.`,
              });
              if (!ok) return;
              patch(d.slug, (prev) => {
                const nextGallery = getEffectiveGallery(prev).filter((u) => u !== url);
                const nextMain = prev.image === url ? nextGallery[0] || "" : prev.image;
                const nextHero = prev.heroImage === url ? nextMain : prev.heroImage;
                return {
                  ...prev,
                  image: nextMain,
                  heroImage: nextHero,
                  galleryImages: nextGallery,
                };
              });
            }}
            onDelete={() => void removeDestination(d)}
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
  d,
  canUp,
  canDown,
  open,
  busyCard,
  busyHero,
  busyGallery,
  onMoveUp,
  onMoveDown,
  onToggle,
  onPatch,
  onUploadCard,
  onUploadHero,
  onAddGallery,
  onRemoveGalleryPhoto,
  onDelete,
}: {
  d: DestinationEntry;
  canUp: boolean;
  canDown: boolean;
  open: boolean;
  busyCard: boolean;
  busyHero: boolean;
  busyGallery: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggle: () => void;
  onPatch: (fn: (d: DestinationEntry) => DestinationEntry) => void;
  onUploadCard: (f: FileList | null) => void;
  onUploadHero: (f: FileList | null) => void;
  onAddGallery: (f: FileList | null) => void;
  onRemoveGalleryPhoto: (url: string) => void | Promise<void>;
  onDelete: () => void;
}) {
  const cardRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const gallery = getEffectiveGallery(d);

  const movePhoto = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= gallery.length) return;
    const next = [...gallery];
    [next[idx], next[target]] = [next[target], next[idx]];
    onPatch((prev) => ({
      ...prev,
      galleryImages: next,
      image: prev.image || next[0] || "",
    }));
  };

  return (
    <div
      className={cn(
        "rounded-2xl border border-border-soft bg-white p-5 shadow-sm transition",
        open && "lg:col-span-2 ring-1 ring-accent/25",
      )}
    >
      <div className="flex flex-wrap gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
          {d.image ? (
            <img src={d.image} alt={d.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">
              No photo
            </div>
          )}
        </div>
        <div className="min-w-[200px] flex-1 space-y-2">
          <input
            className={cn(input, "font-bold")}
            value={d.name}
            placeholder="Destination name"
            onChange={(e) => onPatch((x) => ({ ...x, name: e.target.value }))}
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={cn(input, "min-w-[140px] flex-1 !py-1 text-xs")}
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
              <ImagePlus className="h-3.5 w-3.5" />{" "}
              {busyCard ? "Uploading…" : d.image ? "Replace cover" : "Upload cover"}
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
        rows={open ? 4 : 2}
        className={cn(input, "mt-3 text-xs text-ink-muted")}
        value={d.description}
        placeholder="About the destination — shown in the Explore Sri Lanka detail view and /destinations"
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
          className={cn(
            "rounded-full border px-3.5 py-1 text-[11px] font-semibold transition",
            open
              ? "border-ink bg-ink text-white"
              : "border-border-soft bg-white text-ink hover:bg-surface-alt",
          )}
        >
          {open ? "Hide photos & details" : "Edit photos & details"}
        </button>
        <span className="rounded-full bg-surface-alt px-2.5 py-1 text-[11px] font-medium text-ink-muted">
          {gallery.length} photo{gallery.length === 1 ? "" : "s"}
        </span>
        <span className="rounded-full bg-surface-alt px-2.5 py-1 text-[11px] font-medium text-ink-muted">
          {d.highlights.length} highlight{d.highlights.length === 1 ? "" : "s"}
        </span>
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
        <div className="mt-5 space-y-5 border-t border-border-soft pt-5">
          {/* Multi-photo Destination Gallery */}
          <div className="rounded-xl border border-dashed border-border-soft bg-surface/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className={label}>
                  Destination Gallery Photos ({gallery.length} / 12)
                </span>
                <p className="text-[11px] text-ink-muted">
                  Shown as the main photo &amp; thumbnails when visitors open {d.name} in Explore Sri Lanka and /destinations. Click a photo to set it as the Main cover.
                </p>
              </div>
              <button
                type="button"
                disabled={busyGallery || gallery.length >= 12}
                onClick={() => galleryRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-xs font-bold text-white hover:bg-forest disabled:opacity-40"
              >
                <ImagePlus className="h-3.5 w-3.5" />{" "}
                {busyGallery ? "Uploading…" : "Add photos"}
              </button>
              <input
                ref={galleryRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={(e) => {
                  onAddGallery(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {gallery.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">
                No photos uploaded yet. Click &ldquo;Add photos&rdquo; to upload one or multiple JPG, PNG, or WebP photos (up to 8 MB each).
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {gallery.map((url, photoIdx) => {
                  const isMain = d.image === url;
                  return (
                    <div
                      key={`${url}-${photoIdx}`}
                      className={cn(
                        "group relative overflow-hidden rounded-xl border bg-white",
                        isMain ? "border-accent ring-2 ring-accent/35" : "border-border-soft",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onPatch((prev) => ({ ...prev, image: url }))}
                        className="block aspect-[4/3] w-full overflow-hidden"
                        title="Set as main photo"
                      >
                        <img
                          src={url}
                          alt={`${d.name} photo ${photoIdx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                      {isMain && (
                        <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-accent px-1.5 py-0.5 text-[9px] font-bold text-white">
                          <Star className="h-2.5 w-2.5 fill-current" /> MAIN
                        </span>
                      )}
                      <div className="flex items-center justify-between gap-1 border-t border-border-soft bg-white px-1.5 py-1">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={photoIdx === 0}
                            onClick={() => movePhoto(photoIdx, -1)}
                            aria-label="Move photo left"
                            className="rounded p-1 text-ink-muted hover:bg-surface-alt hover:text-ink disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={photoIdx === gallery.length - 1}
                            onClick={() => movePhoto(photoIdx, 1)}
                            aria-label="Move photo right"
                            className="rounded p-1 text-ink-muted hover:bg-surface-alt hover:text-ink disabled:opacity-30"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onRemoveGalleryPhoto(url)}
                          aria-label="Delete photo"
                          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Wide Hero Banner */}
          <div className="rounded-xl border border-dashed border-border-soft bg-surface/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className={label}>Optional Wide Hero Banner</span>
                <p className="text-[10px] text-ink-muted">
                  Defaults to your Main photo if cleared.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyHero}
                  onClick={() => heroRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
                >
                  <ImagePlus className="h-3.5 w-3.5" />{" "}
                  {busyHero ? "Uploading…" : d.heroImage ? "Replace hero" : "Upload hero"}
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
              <img
                src={d.heroImage}
                alt={`${d.name} hero banner`}
                className="mt-2 h-24 w-full rounded-lg object-cover"
              />
            )}
          </div>

          {/* Structured Editable Travel Highlights & Nearby Attractions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <EditableTextList
              title="Travel Highlights"
              placeholder="Add a highlight (e.g. Summit views)…"
              items={d.highlights || []}
              onChange={(highlights) => onPatch((x) => ({ ...x, highlights }))}
            />
            <EditableTextList
              title="Nearby Attractions"
              placeholder="Add nearby place (e.g. Pidurangala Rock)…"
              items={d.nearby || []}
              onChange={(nearby) => onPatch((x) => ({ ...x, nearby }))}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function EditableTextList({
  title,
  placeholder,
  items,
  onChange,
}: {
  title: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const val = draft.trim();
    if (!val) return;
    onChange([...items, val]);
    setDraft("");
  };

  return (
    <div className="space-y-2 rounded-xl border border-border-soft bg-surface/40 p-3.5">
      <label className={label}>{title}</label>
      <div className="space-y-1.5">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <input
              className={cn(input, "!py-1 text-xs")}
              value={item}
              onChange={(e) => {
                const next = [...items];
                next[idx] = e.target.value;
                onChange(next);
              }}
            />
            <button
              type="button"
              aria-label={`Remove ${title} item`}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-[11px] text-ink-muted">No items yet.</p>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          className={cn(input, "!py-1 text-xs")}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-3 py-1 text-[11px] font-bold text-white hover:bg-forest"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>
    </div>
  );
}
