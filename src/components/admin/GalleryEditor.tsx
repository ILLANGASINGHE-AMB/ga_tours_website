"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { GalleryCategory, GalleryItem } from "@/types/cms";
import { cn, generateId } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const CATEGORIES: GalleryCategory[] = [
  "Vehicles",
  "Tourism",
  "Weddings",
  "Events",
  "Company",
];

const PRESET_IMAGES = [
  { label: "Toyota HiAce", value: "/images/toyota-hiace.jpg" },
  { label: "Toyota Aqua", value: "/images/toyota-aqua.jpg" },
  { label: "Wagon R 01", value: "/images/suzuki-wagon-r-01.jpg" },
  { label: "Wagon R 02", value: "/images/suzuki-wagon-r-02.jpg" },
  { label: "Mercedes-Benz Sedan", value: "/images/mercedes-benz-sedan.jpg" },
  { label: "Toyota Prado", value: "/images/toyota-prado.jpg" },
  { label: "Sri Lanka Highlands", value: "/images/tourism-highlands.jpg" },
];

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

export function GalleryEditor({
  items,
  onChange,
  onSave,
}: {
  items: GalleryItem[];
  onChange: (next: GalleryItem[]) => void;
  onSave: (next: GalleryItem[], summary?: string) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingNew, setUploadingNew] = useState(false);

  // Add form state
  const [newTitle, setNewTitle] = useState("");
  const [newCaption, setNewCaption] = useState("");
  const [newAlt, setNewAlt] = useState("");
  const [newCat, setNewCat] = useState<GalleryCategory>("Vehicles");
  const [newImage, setNewImage] = useState("");
  const addFileRef = useRef<HTMLInputElement>(null);

  const edit = (next: GalleryItem[]) => {
    onChange(next);
    setDirty(true);
  };

  const patch = (id: string, fn: (item: GalleryItem) => GalleryItem) =>
    edit(items.map((item) => (item.id === id ? fn(item) : item)));

  async function handleUploadNew(files: FileList | null) {
    if (!files?.length) return;
    setUploadingNew(true);
    try {
      const urls = await uploadImages(files);
      if (urls.length === 1) {
        setNewImage(urls[0]);
        notify("info", `Photo uploaded. Add a title and click "Add Photo".`);
      } else {
        // Multi-upload creates a gallery item per uploaded image immediately
        const created: GalleryItem[] = urls.map((url, idx) => ({
          id: generateId("gal"),
          title: newTitle.trim() ? `${newTitle.trim()} ${idx + 1}` : `Gallery Photo ${items.length + idx + 1}`,
          caption: newCaption.trim() || "Approved GA Tours photo",
          category: newCat,
          image: url,
          alt: newAlt.trim() || newTitle.trim() || `GA Tours ${newCat.toLowerCase()} photo`,
          featured: true,
          visible: true,
          order: idx + 1,
        }));
        const next = [...created, ...items].map((g, i) => ({ ...g, order: i + 1 }));
        if (await onSave(next, `Added ${created.length} gallery photo(s).`)) {
          setNewTitle("");
          setNewCaption("");
          setNewAlt("");
          setNewImage("");
          setShowAdd(false);
          setDirty(false);
        }
      }
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploadingNew(false);
    }
  }

  async function handleAddSingle() {
    const title = newTitle.trim();
    if (!title) return notify("error", "Enter a title for the photo.");
    if (!newImage) return notify("error", "Upload a photo (or select a preset image) first.");

    const item: GalleryItem = {
      id: generateId("gal"),
      title,
      caption: newCaption.trim() || "Approved GA Tours photo",
      category: newCat,
      image: newImage,
      alt: newAlt.trim() || title,
      featured: true,
      visible: true,
      order: 1,
    };
    const next = [item, ...items].map((g, i) => ({ ...g, order: i + 1 }));
    setSaving(true);
    try {
      if (await onSave(next, "Added new gallery photo.")) {
        setNewTitle("");
        setNewCaption("");
        setNewAlt("");
        setNewImage("");
        setShowAdd(false);
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleReplaceImage(id: string, files: FileList | null) {
    if (!files?.length) return;
    setBusyId(id);
    try {
      const [url] = await uploadImages(files);
      patch(id, (g) => ({ ...g, image: url }));
      notify("info", `Photo replaced. Click "Save gallery" to apply.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: GalleryItem) {
    const ok = await confirmDelete({
      title: "Delete this photo?",
      message: `"${item.title}" will be removed from the gallery and its uploaded file deleted from storage.`,
    });
    if (!ok) return;
    const next = items.filter((g) => g.id !== item.id).map((g, i) => ({ ...g, order: i + 1 }));
    setSaving(true);
    try {
      if (await onSave(next, "Photo deleted from gallery.")) {
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAll() {
    const missingTitle = items.find((g) => !g.title.trim());
    if (missingTitle) return notify("error", "Every gallery photo needs a title.");
    const missingImg = items.find((g) => !g.image);
    if (missingImg) return notify("error", `"${missingImg.title}" needs an image.`);
    const cleaned = items.map((g, i) => ({
      ...g,
      title: g.title.trim(),
      caption: g.caption.trim(),
      alt: g.alt.trim() || g.title.trim(),
      order: i + 1,
    }));
    setSaving(true);
    try {
      if (await onSave(cleaned, "Gallery saved and live.")) {
        setDirty(false);
      }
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
              Gallery Management
            </h1>
            <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
              Upload, edit titles &amp; captions, replace, hide, or delete photos. Changes auto-update the live gallery.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition disabled:opacity-60 lg:px-5 lg:py-2.5",
              dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light"
            )}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving…" : dirty ? <>Save gallery •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save gallery"}
          </button>
        </div>

        {/* Add Gallery Item */}
        <div className="rounded-2xl border border-dashed border-border-soft bg-white">
          <button
            type="button"
            onClick={() => setShowAdd((o) => !o)}
            aria-expanded={showAdd}
            className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Plus className="h-4 w-4" /> Add new photo
            </span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div className={cn("p-4 pt-2 lg:block lg:p-5", showAdd ? "block" : "hidden")}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="hidden text-xs font-bold uppercase tracking-wider text-ink-muted lg:block">
                Add Gallery Item
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingNew}
                  onClick={() => addFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-surface px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-surface-alt disabled:opacity-40"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingNew ? "Uploading…" : "Upload photo(s)"}
                </button>
                <input
                  ref={addFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  onChange={(e) => {
                    handleUploadNew(e.target.files);
                    e.target.value = "";
                  }}
                />
                {newImage && (
                  <button
                    type="button"
                    onClick={() => setNewImage("")}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <X className="h-3 w-3" /> Clear preview
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title (required)"
                className={cn(input, "py-2")}
              />
              <input
                type="text"
                value={newCaption}
                onChange={(e) => setNewCaption(e.target.value)}
                placeholder="Caption"
                className={cn(input, "py-2")}
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as GalleryCategory)}
                aria-label="Category"
                className={cn(input, "py-2")}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat}>{cat}</option>
                ))}
              </select>
              <select
                value={PRESET_IMAGES.some((p) => p.value === newImage) ? newImage : ""}
                onChange={(e) => {
                  if (e.target.value) setNewImage(e.target.value);
                }}
                aria-label="Or choose preset image"
                className={cn(input, "py-2")}
              >
                <option value="">Or pick preset…</option>
                {PRESET_IMAGES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={saving || uploadingNew}
                onClick={handleAddSingle}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-forest disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Photo
              </button>
            </div>

            {newImage && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-border-soft bg-surface/60 p-2.5">
                <img
                  src={newImage}
                  alt={newAlt || newTitle || "New gallery preview"}
                  className="h-16 w-24 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <label className={label}>SEO Alt Text (optional)</label>
                  <input
                    type="text"
                    value={newAlt}
                    onChange={(e) => setNewAlt(e.target.value)}
                    placeholder="Describe this photo for Google Image Search"
                    className={cn(input, "mt-1 text-xs")}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Existing gallery cards — every field directly editable */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <GalleryCard
            key={item.id}
            item={item}
            busy={busyId === item.id}
            onPatch={(fn) => patch(item.id, fn)}
            onReplaceImage={(files) => handleReplaceImage(item.id, files)}
            onDelete={() => handleDelete(item)}
          />
        ))}
        {items.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border-soft bg-white p-10 text-center text-sm text-ink-muted">
            No gallery photos yet. Upload one above to get started.
          </div>
        )}
      </div>
    </div>
  );
}

function GalleryCard({
  item,
  busy,
  onPatch,
  onReplaceImage,
  onDelete,
}: {
  item: GalleryItem;
  busy: boolean;
  onPatch: (fn: (g: GalleryItem) => GalleryItem) => void;
  onReplaceImage: (files: FileList | null) => void;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm",
        item.visible ? "border-border-soft" : "border-amber-200 opacity-80"
      )}
    >
      <div className="group relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        <img
          src={item.image}
          alt={item.alt || item.title}
          className="h-full w-full object-cover"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-ink shadow-md backdrop-blur transition hover:bg-white disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          {busy ? "Uploading…" : "Replace photo"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            onReplaceImage(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <select
            value={item.category}
            aria-label="Photo category"
            onChange={(e) =>
              onPatch((g) => ({ ...g, category: e.target.value as GalleryCategory }))
            }
            className="rounded-lg border border-border-soft bg-surface px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-dark focus:border-forest focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={label}>Title</label>
          <input
            type="text"
            value={item.title}
            placeholder="Photo title"
            onChange={(e) => onPatch((g) => ({ ...g, title: e.target.value }))}
            className={cn(input, "mt-0.5 font-semibold")}
          />
        </div>

        <div>
          <label className={label}>Caption</label>
          <textarea
            rows={2}
            value={item.caption}
            placeholder="Short caption"
            onChange={(e) => onPatch((g) => ({ ...g, caption: e.target.value }))}
            className={cn(input, "mt-0.5 text-xs text-ink-muted")}
          />
        </div>

        <div>
          <label className={label}>SEO Alt Text</label>
          <input
            type="text"
            value={item.alt}
            placeholder="Describe this photo for search engines"
            onChange={(e) => onPatch((g) => ({ ...g, alt: e.target.value }))}
            className={cn(input, "mt-0.5 text-xs")}
          />
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => onPatch((g) => ({ ...g, visible: !g.visible }))}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold",
              item.visible
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-border-soft bg-surface text-ink-muted"
            )}
          >
            {item.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            {item.visible ? "Visible" : "Hidden"}
          </button>

          <button
            type="button"
            onClick={() => onPatch((g) => ({ ...g, featured: !g.featured }))}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold",
              item.featured
                ? "border-accent bg-accent-soft text-accent-dark"
                : "border-border-soft bg-white text-ink-muted"
            )}
          >
            <Star className="h-3 w-3" />
            {item.featured ? "Featured" : "Standard"}
          </button>

          <button
            type="button"
            aria-label="Delete photo"
            onClick={onDelete}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
