"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import type { AboutPageContent, AboutPhoto } from "@/types/cms";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const MAX_PHOTOS = 5;
const MAX_STATS = 6;

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

function initialPhotos(about: AboutPageContent): AboutPhoto[] {
  if (Array.isArray(about.photos) && about.photos.length > 0) {
    return about.photos.slice(0, MAX_PHOTOS);
  }
  const fallback: AboutPhoto[] = [];
  if (about.photoFront) fallback.push({ url: about.photoFront, alt: about.photoFrontAlt || "" });
  if (about.photoBack && about.photoBack !== about.photoFront) {
    fallback.push({ url: about.photoBack, alt: about.photoBackAlt || "" });
  }
  return fallback;
}

export function AboutEditor({
  about,
  onSave,
}: {
  about: AboutPageContent;
  onSave: (
    next: {
      eyebrow: string;
      headline: string;
      story: string;
      coverageTitle: string;
      ctaLabel: string;
      stats: { label: string; value: string }[];
      photos: AboutPhoto[];
    },
    summary?: string
  ) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [eyebrow, setEyebrow] = useState(about.eyebrow);
  const [headline, setHeadline] = useState(about.headline);
  const [story, setStory] = useState(about.story);
  const [coverageTitle, setCoverageTitle] = useState(about.coverageTitle);
  const [ctaLabel, setCtaLabel] = useState(about.ctaLabel);
  const [stats, setStats] = useState(about.stats);
  const [photos, setPhotos] = useState<AboutPhoto[]>(() => initialPhotos(about));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyIdx, setBusyIdx] = useState<number | null>(null);
  const addRef = useRef<HTMLInputElement>(null);

  const markDirty = () => setDirty(true);

  async function handleAddPhotos(files: FileList | null) {
    if (!files?.length) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      return notify("error", `Maximum ${MAX_PHOTOS} photos allowed in the About stack.`);
    }
    const picked = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      notify("info", `Only ${remaining} more photo(s) can fit (max ${MAX_PHOTOS}).`);
    }
    const dt = new DataTransfer();
    picked.forEach((f) => dt.items.add(f));

    setUploading(true);
    try {
      const urls = await uploadImages(dt.files);
      setPhotos((prev) => [
        ...prev,
        ...urls.map((url) => ({ url, alt: "GA Tours Sri Lanka" })),
      ].slice(0, MAX_PHOTOS));
      markDirty();
      notify("info", `Uploaded ${urls.length} photo(s). Click "Save About page" to publish.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleReplace(idx: number, files: FileList | null) {
    if (!files?.length) return;
    setBusyIdx(idx);
    try {
      const [url] = await uploadImages(files);
      setPhotos((prev) => prev.map((p, i) => (i === idx ? { ...p, url } : p)));
      markDirty();
      notify("info", `Photo replaced. Click "Save About page" to publish.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyIdx(null);
    }
  }

  function movePhoto(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    markDirty();
  }

  async function removePhoto(idx: number) {
    const ok = await confirmDelete({
      title: "Remove this photo?",
      message: "It will be removed from the About photo stack and unused files are deleted from Supabase Storage when saved.",
    });
    if (!ok) return;
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    markDirty();
  }

  async function save() {
    if (!headline.trim()) return notify("error", "Headline cannot be empty.");
    setSaving(true);
    try {
      const payload = {
        eyebrow: eyebrow.trim(),
        headline: headline.trim(),
        story,
        coverageTitle: coverageTitle.trim(),
        ctaLabel: ctaLabel.trim(),
        stats: stats.map((s) => ({ label: s.label.trim(), value: s.value.trim() })).filter((s) => s.label || s.value),
        photos: photos.slice(0, MAX_PHOTOS).map((p) => ({ url: p.url, alt: p.alt.trim() })),
      };
      if (await onSave(payload, "About page saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 flex items-center justify-between gap-3 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
        <div className="min-w-0">
          <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">
            About Page Management
          </h1>
          <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
            Edit the About page story, stats, and interactive photo stack (maximum {MAX_PHOTOS} photos, stored in <code>public.about_section</code>).
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={save}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition disabled:opacity-60 lg:px-5 lg:py-2.5",
            dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light"
          )}
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {saving ? "Saving…" : dirty ? <>Save About page •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save About page"}
        </button>
      </div>

      {/* Photo Stack Editor */}
      <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Interactive Photo Stack ({photos.length} / {MAX_PHOTOS})
            </h2>
            <p className="text-xs text-ink-muted">
              Visitors can click/tap the top photo (or arrows/dots) on /about to shuffle through the stack with smooth animation. Photo #1 sits on top.
            </p>
          </div>
          <button
            type="button"
            disabled={uploading || photos.length >= MAX_PHOTOS}
            onClick={() => addRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-forest disabled:opacity-40"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {uploading ? "Uploading…" : photos.length >= MAX_PHOTOS ? "Max 5 Reached" : "Add Photo(s)"}
          </button>
          <input
            ref={addRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              handleAddPhotos(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo, idx) => (
            <PhotoStackItem
              key={`${photo.url}-${idx}`}
              photo={photo}
              idx={idx}
              total={photos.length}
              busy={busyIdx === idx}
              onAlt={(alt) => {
                setPhotos((prev) => prev.map((p, i) => (i === idx ? { ...p, alt } : p)));
                markDirty();
              }}
              onReplace={(f) => handleReplace(idx, f)}
              onMoveUp={() => movePhoto(idx, -1)}
              onMoveDown={() => movePhoto(idx, 1)}
              onDelete={() => removePhoto(idx)}
            />
          ))}
          {photos.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-border-soft p-8 text-center text-xs text-ink-muted">
              No photos yet. Click &ldquo;Add Photo(s)&rdquo; to upload up to {MAX_PHOTOS} photos.
            </div>
          )}
        </div>
      </div>

      {/* Text Copy */}
      <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm space-y-4">
        <h2 className="font-serif text-lg font-semibold text-ink">Page Copy</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Small Top Label (Eyebrow)</label>
            <input
              className={input}
              value={eyebrow}
              onChange={(e) => { setEyebrow(e.target.value); markDirty(); }}
            />
          </div>
          <div>
            <label className={label}>Button Label</label>
            <input
              className={input}
              value={ctaLabel}
              onChange={(e) => { setCtaLabel(e.target.value); markDirty(); }}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Headline</label>
            <textarea
              rows={2}
              className={cn(input, "font-semibold")}
              value={headline}
              onChange={(e) => { setHeadline(e.target.value); markDirty(); }}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Our Story (leave a blank line between paragraphs)</label>
            <textarea
              rows={7}
              className={input}
              value={story}
              onChange={(e) => { setStory(e.target.value); markDirty(); }}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Service Coverage Box Title</label>
            <input
              className={input}
              value={coverageTitle}
              onChange={(e) => { setCoverageTitle(e.target.value); markDirty(); }}
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              The service area text itself is edited under SEO &amp; Settings.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Boxes */}
      <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Stats Under Photo Stack ({stats.length} / {MAX_STATS})
          </h2>
          <button
            type="button"
            disabled={stats.length >= MAX_STATS}
            onClick={() => { setStats((prev) => [...prev, { label: "", value: "" }]); markDirty(); }}
            className="inline-flex items-center gap-1 rounded-full border border-border-soft px-3 py-1 text-xs font-semibold hover:bg-surface-alt disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add stat
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {stats.map((st, idx) => (
            <div key={idx} className="flex items-center gap-2 rounded-xl border border-border-soft p-2.5">
              <input
                className={input}
                placeholder="Value (e.g. 6 Vehicles)"
                value={st.value}
                onChange={(e) => {
                  setStats((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)));
                  markDirty();
                }}
              />
              <input
                className={input}
                placeholder="Label (e.g. Curated Fleet)"
                value={st.label}
                onChange={(e) => {
                  setStats((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)));
                  markDirty();
                }}
              />
              <button
                type="button"
                aria-label="Remove stat"
                onClick={() => { setStats((prev) => prev.filter((_, i) => i !== idx)); markDirty(); }}
                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhotoStackItem({
  photo, idx, total, busy, onAlt, onReplace, onMoveUp, onMoveDown, onDelete,
}: {
  photo: AboutPhoto;
  idx: number;
  total: number;
  busy: boolean;
  onAlt: (alt: string) => void;
  onReplace: (f: FileList | null) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-xl border border-border-soft bg-white p-3 space-y-2.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-alt">
        <img src={photo.url} alt={photo.alt || `About photo ${idx + 1}`} className="h-full w-full object-cover" />
        <span className="absolute left-2 top-2 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
          {idx === 0 ? "Top #1" : `#${idx + 1}`}
        </span>
      </div>
      <div>
        <label className={label}>SEO Alt Text</label>
        <input
          className={cn(input, "text-xs")}
          value={photo.alt}
          placeholder="Describe this photo"
          onChange={(e) => onAlt(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-full border border-border-soft px-2.5 py-1 text-[11px] font-semibold hover:bg-surface-alt disabled:opacity-40"
        >
          <ImagePlus className="h-3 w-3" /> {busy ? "Uploading…" : "Replace"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            onReplace(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={idx === 0}
          onClick={onMoveUp}
          aria-label="Move photo earlier"
          className="rounded-lg border border-border-soft p-1 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={idx === total - 1}
          onClick={onMoveDown}
          aria-label="Move photo later"
          className="rounded-lg border border-border-soft p-1 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete photo"
          className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>
    </div>
  );
}
