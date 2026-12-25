"use client";

import { useRef, useState } from "react";
import { Archive, ChevronDown, Eye, EyeOff, ImagePlus, Loader2, Plus, Star, Trash2, X } from "lucide-react";
import type { ServiceContent, ServiceSlug, Vehicle } from "@/types/cms";
import { cn, formatServiceName } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";
import { isHexColor, swatchFor } from "@/lib/vehicleColor";

const input = "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm";
const label = "block text-[11px] font-semibold text-ink-muted";
const DEFAULT_SERVICES: ServiceSlug[] = ["rent-a-car", "tourism", "wedding-and-events"];

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

function blankVehicle(name: string, service: ServiceSlug, order: number, slugs: Set<string>): Vehicle {
  let slug = slugify(name) || "vehicle";
  for (let n = 2; slugs.has(slug); n++) slug = `${slugify(name)}-${n}`;
  return {
    id: `veh-${slug}-${Date.now().toString(36)}`,
    slug,
    name,
    shortName: name,
    service,
    categoryLabel: "",
    manufacturer: name.split(" ")[0]?.toUpperCase() || "",
    backdropWord: name.toUpperCase().slice(0, 20),
    tagline: "",
    description: "",
    startingPrice: "",
    startingPriceForeign: "",
    priceUnit: "",
    availabilityNote: "Available for inquiry",
    featured: false,
    active: false, // hidden until photos and details are ready
    archived: false,
    image: "",
    cutoutImage: "",
    galleryImages: [],
    features: [],
    specs: { capacity: "", transmission: "Automatic", fuelType: "Petrol", luggage: "", ac: "", driverOption: "", year: "", color: "" },
    order,
  };
}

export function FleetEditor({
  vehicles,
  services = [],
  onChange,
  onSave,
}: {
  vehicles: Vehicle[];
  services?: ServiceContent[];
  onChange: (v: Vehicle[]) => void;
  onSave: (v: Vehicle[]) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const serviceOptions: { slug: string; title: string }[] =
    services.length > 0
      ? services.map((s) => ({ slug: s.slug, title: s.title }))
      : DEFAULT_SERVICES.map((slug) => ({ slug, title: formatServiceName(slug) }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cutoutBusyId, setCutoutBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newService, setNewService] = useState<ServiceSlug>(serviceOptions[0]?.slug || "rent-a-car");

  const edit = (next: Vehicle[]) => { onChange(next); setDirty(true); };
  const patch = (id: string, fn: (v: Vehicle) => Vehicle) => edit(vehicles.map((v) => (v.id === id ? fn(v) : v)));

  async function addPhotos(id: string, files: FileList | null) {
    if (!files?.length) return;
    setBusyId(id);
    try {
      const urls = await uploadImages(files);
      patch(id, (v) => ({
        ...v,
        image: v.image || urls[0],
        galleryImages: [...v.galleryImages, ...urls].slice(0, 20),
      }));
      notify("info", `${urls.length} photo(s) uploaded. Click "Save fleet" to apply.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function uploadCutout(id: string, files: FileList | null) {
    if (!files?.length) return;
    const file = files[0];
    if (file.type && !["image/png", "image/webp", "image/jpeg"].includes(file.type)) {
      return notify("error", "Upload a transparent PNG or WebP image (JPG also supported).");
    }
    setCutoutBusyId(id);
    try {
      const [url] = await uploadImages(files);
      patch(id, (v) => ({
        ...v,
        cutoutImage: url,
        image: v.image || url,
        galleryImages: v.image ? v.galleryImages : [url, ...v.galleryImages],
      }));
      notify("info", `Transparent cutout uploaded. Click "Save fleet" to update the website.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Cutout upload failed.");
    } finally {
      setCutoutBusyId(null);
    }
  }

  function removePhoto(id: string, url: string) {
    patch(id, (v) => {
      const gallery = v.galleryImages.filter((g) => g !== url);
      const image = v.image === url ? gallery[0] || "" : v.image;
      return { ...v, galleryImages: gallery, image };
    });
  }

  function addVehicle() {
    const name = newName.trim();
    if (!name) return notify("error", "Enter a vehicle name first.");
    const v = blankVehicle(name, newService, vehicles.length + 1, new Set(vehicles.map((x) => x.slug)));
    edit([...vehicles, v]);
    setNewName("");
    setShowAdd(false);
    setExpanded(v.id);
    notify("info", "Vehicle added as Hidden. Add photos and details, then Save fleet.");
  }

  async function save() {
    // A vehicle needs a photo before it can be saved; main photo must be part of its gallery.
    const missing = vehicles.find((v) => !v.image && !v.cutoutImage);
    if (missing) return notify("error", `"${missing.name}" needs at least one photo (or a transparent cutout).`);
    const cleaned = vehicles.map((v, i) => {
      const mainImg = v.image || v.cutoutImage || "";
      return {
        ...v,
        image: mainImg,
        cutoutImage: v.cutoutImage || "",
        order: i + 1,
        galleryImages: v.galleryImages.includes(mainImg) ? v.galleryImages : [mainImg, ...v.galleryImages],
      };
    });
    setSaving(true);
    try {
      if (await onSave(cleaned)) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="max-lg:contents lg:sticky lg:top-0 lg:z-30 lg:-mx-8 lg:-mt-8 lg:border-b lg:border-border-soft lg:bg-surface lg:px-8 lg:pb-4 lg:pt-8 lg:space-y-3">
      <div className="flex items-center justify-between gap-3 lg:flex-wrap lg:gap-4 max-lg:sticky max-lg:top-[var(--bar,2.75rem)] max-lg:z-30 max-lg:-mx-5 max-lg:-mt-5 max-lg:border-b max-lg:border-border-soft max-lg:bg-surface/95 max-lg:px-4 max-lg:py-2 max-lg:backdrop-blur max-lg:transition-[top] max-lg:duration-200 sm:max-lg:-mx-8 sm:max-lg:px-8">
        <div className="min-w-0">
          <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">Vehicle Fleet Management</h1>
          <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">Add vehicles, upload or remove photos, edit details, and control visibility.</p>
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
          {saving ? "Saving…" : dirty ? <>Save fleet •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save fleet"}
        </button>
      </div>

      {/* Add vehicle: collapsed to one slim row on phones */}
      <div className="rounded-2xl border border-dashed border-border-soft bg-white">
        <button
          type="button"
          onClick={() => setShowAdd((o) => !o)}
          aria-expanded={showAdd}
          className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4" /> Add new vehicle</span>
          <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
        </button>
        <div className={cn("grid grid-cols-[1fr_auto] gap-2 p-4 pt-2 lg:flex lg:flex-wrap lg:items-end lg:gap-3", showAdd ? "grid" : "hidden lg:flex")}>
          <div className="col-span-2 min-w-[200px] lg:col-span-1 lg:flex-1">
            <label className={cn(label, "hidden lg:block")}>New vehicle name</label>
            <input className={cn(input, "py-2.5 text-base lg:py-1.5 lg:text-sm")} value={newName} placeholder="Vehicle name, e.g. Toyota Axio" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addVehicle()} />
          </div>
          <div>
            <label className={cn(label, "hidden lg:block")}>Service</label>
            <select className={cn(input, "py-2.5 text-base lg:py-1.5 lg:text-sm")} value={newService} onChange={(e) => setNewService(e.target.value as ServiceSlug)}>
              {serviceOptions.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
            </select>
          </div>
          <button type="button" onClick={addVehicle} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white lg:px-4 lg:py-2 lg:text-xs"><Plus className="h-3.5 w-3.5" /> Add</button>
        </div>
      </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {vehicles.map((v) => (
          <FleetCard
            key={v.id}
            v={v}
            serviceOptions={serviceOptions}
            open={expanded === v.id}
            busy={busyId === v.id}
            cutoutBusy={cutoutBusyId === v.id}
            onToggleOpen={() => setExpanded(expanded === v.id ? null : v.id)}
            onPatch={(fn) => patch(v.id, fn)}
            onAddPhotos={(f) => addPhotos(v.id, f)}
            onUploadCutout={(f) => uploadCutout(v.id, f)}
            onRemoveCutout={async () => {
              if (await confirmDelete({ title: "Remove transparent cutout?", message: `The cutout image for "${v.name}" will be removed (and deleted from storage) once you save the fleet.` })) {
                patch(v.id, (x) => ({ ...x, cutoutImage: "" }));
              }
            }}
            onRemovePhoto={async (u) => {
              if (await confirmDelete({ title: "Delete this photo?", message: `It will be removed from "${v.name}" once you save the fleet.` })) removePhoto(v.id, u);
            }}
            onDelete={async () => {
              if (await confirmDelete({ title: `Delete "${v.name}"?`, message: "The vehicle and its page will be removed once you save the fleet. To just hide it, use Archive instead." }))
                edit(vehicles.filter((x) => x.id !== v.id));
            }}
          />
        ))}
      </div>
    </div>
  );
}

function FleetCard({
  v, serviceOptions, open, busy, cutoutBusy, onToggleOpen, onPatch, onAddPhotos, onUploadCutout, onRemoveCutout, onRemovePhoto, onDelete,
}: {
  v: Vehicle; serviceOptions: { slug: string; title: string }[]; open: boolean; busy: boolean; cutoutBusy: boolean;
  onToggleOpen: () => void;
  onPatch: (fn: (v: Vehicle) => Vehicle) => void;
  onAddPhotos: (f: FileList | null) => void;
  onUploadCutout: (f: FileList | null) => void;
  onRemoveCutout: () => void | Promise<void>;
  onRemovePhoto: (url: string) => void | Promise<void>;
  onDelete: () => void | Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cutoutRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Vehicle>(k: K, val: Vehicle[K]) => onPatch((x) => ({ ...x, [k]: val }));
  const setSpec = <K extends keyof Vehicle["specs"]>(k: K, val: Vehicle["specs"][K]) => onPatch((x) => ({ ...x, specs: { ...x.specs, [k]: val } }));
  const flag = (k: "featured" | "active" | "archived") => set(k, !v[k]);

  return (
    <div className={cn("rounded-2xl border bg-white p-5 shadow-sm", v.archived ? "border-amber-200 opacity-75" : "border-border-soft")}>
      <div className="flex gap-4">
        {v.image ? (
          <img src={v.image} alt={v.name} className="h-24 w-32 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="flex h-24 w-32 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-center text-[11px] text-ink-muted">No photo yet</div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <input
            className={cn(input, "font-bold")}
            value={v.name}
            onChange={(e) => {
              const nextName = e.target.value;
              onPatch((x) => {
                const prevFirst = (x.name.trim().split(/\s+/)[0] || "").toUpperCase();
                const nextFirst = (nextName.trim().split(/\s+/)[0] || "").toUpperCase();
                const prevRest = (x.name.trim().split(/\s+/).slice(1).join(" ") || x.name.trim()).toUpperCase();
                const nextRest = (nextName.trim().split(/\s+/).slice(1).join(" ") || nextName.trim()).toUpperCase();
                return {
                  ...x,
                  name: nextName,
                  shortName: !x.shortName || x.shortName === x.name ? nextName : x.shortName,
                  manufacturer: !x.manufacturer || x.manufacturer.toUpperCase() === prevFirst ? nextFirst : x.manufacturer,
                  backdropWord:
                    !x.backdropWord ||
                    x.backdropWord.toUpperCase() === x.name.trim().toUpperCase() ||
                    x.backdropWord.toUpperCase() === (x.shortName || "").trim().toUpperCase() ||
                    x.backdropWord.toUpperCase() === prevRest
                      ? nextRest.slice(0, 40)
                      : x.backdropWord,
                };
              });
            }}
          />
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[110px] flex-1">
              <label className={label}>Local Price</label>
              <input className={cn(input, "!py-1 text-xs")} value={v.startingPrice || ""} placeholder="e.g. LKR 4,500" onChange={(e) => set("startingPrice", e.target.value)} />
            </div>
            <div className="min-w-[110px] flex-1">
              <label className={label}>Foreign Price</label>
              <input className={cn(input, "!py-1 text-xs")} value={v.startingPriceForeign || ""} placeholder="e.g. USD 35" onChange={(e) => set("startingPriceForeign", e.target.value)} />
            </div>
            <span className="inline-flex h-[29px] items-center rounded-lg bg-surface-alt px-2.5 text-[11px] font-semibold text-ink-muted">{formatServiceName(v.service)}</span>
          </div>
        </div>
      </div>

      {/* Photos */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className={label}>Photos ({v.galleryImages.length}) · click a photo to make it the main image</span>
          <button type="button" disabled={busy || v.galleryImages.length >= 20} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 rounded-full border border-border-soft px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40">
            <ImagePlus className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Add photos"}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { onAddPhotos(e.target.files); e.target.value = ""; }} />
        </div>
        <div className="flex flex-wrap gap-2">
          {v.galleryImages.map((url) => (
            <div key={url} className="group relative">
              <img
                src={url}
                alt=""
                onClick={() => set("image", url)}
                className={cn("h-16 w-20 cursor-pointer rounded-lg object-cover", v.image === url ? "ring-2 ring-accent" : "opacity-80 hover:opacity-100")}
              />
              {v.image === url && <span className="absolute bottom-0.5 left-0.5 rounded bg-accent px-1 text-[9px] font-bold text-white">MAIN</span>}
              <button type="button" aria-label="Remove photo" onClick={() => onRemovePhoto(url)} className="absolute -right-1.5 -top-1.5 hidden rounded-full bg-red-600 p-0.5 text-white group-hover:block"><X className="h-3 w-3" /></button>
            </div>
          ))}
          {v.galleryImages.length === 0 && <p className="text-xs text-ink-muted">JPG, PNG or WebP, up to 8 MB each.</p>}
        </div>
      </div>

      {/* Transparent cutout photo for Our Fleet & Service hero showcases */}
      <div className="mt-3 rounded-xl border border-dashed border-border-soft bg-surface/70 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className={label}>Transparent cutout (Our Fleet &amp; Hero showcase)</span>
            <p className="text-[10px] text-ink-muted">Upload a background-removed PNG or WebP (up to 8 MB).</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={cutoutBusy}
              onClick={() => cutoutRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {cutoutBusy ? "Uploading…" : v.cutoutImage ? "Replace cutout" : "Upload cutout"}
            </button>
            {v.cutoutImage && (
              <button
                type="button"
                aria-label="Remove cutout photo"
                onClick={onRemoveCutout}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
          <input
            ref={cutoutRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            hidden
            onChange={(e) => {
              onUploadCutout(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {v.cutoutImage && (
          <div
            className="mt-2.5 flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border-soft"
            style={{
              backgroundImage:
                "linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)",
              backgroundSize: "14px 14px",
              backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
              backgroundColor: "#f9fafb",
            }}
          >
            <img
              src={v.cutoutImage}
              alt={`${v.name} transparent cutout preview`}
              className="h-full w-auto object-contain p-1"
            />
          </div>
        )}
      </div>

      <textarea rows={2} className={cn(input, "mt-3 text-xs text-ink-muted")} value={v.tagline} placeholder="Short tagline" onChange={(e) => set("tagline", e.target.value)} />

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => flag("featured")} className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold", v.featured ? "border-accent bg-accent-soft text-accent-dark" : "border-border-soft bg-white text-ink-muted")}><Star className="h-3 w-3" />{v.featured ? "Featured" : "Not Featured"}</button>
        <button type="button" onClick={() => flag("active")} className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold", v.active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-border-soft bg-surface text-ink-muted")}>{v.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}{v.active ? "Active" : "Hidden"}</button>
        <button type="button" onClick={() => flag("archived")} className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"><Archive className="h-3 w-3" />{v.archived ? "Restore" : "Archive"}</button>
        <button type="button" onClick={onToggleOpen} className="rounded-full border border-border-soft px-3 py-1 text-[11px] font-semibold">{open ? "Hide details" : "More details"}</button>
        <button type="button" onClick={onDelete} className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" />Delete</button>
      </div>

      {open && (
        <div className="mt-4 space-y-3 border-t border-border-soft pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={label}>Service</label>
              <select className={input} value={v.service} onChange={(e) => set("service", e.target.value as ServiceSlug)}>
                {serviceOptions.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
                {!serviceOptions.some((s) => s.slug === v.service) && (
                  <option value={v.service}>{formatServiceName(v.service)}</option>
                )}
              </select></div>
            <div><label className={label}>Category label</label><input className={input} value={v.categoryLabel} onChange={(e) => set("categoryLabel", e.target.value)} /></div>
            <div><label className={label}>Brand eyebrow (e.g. TOYOTA)</label><input className={input} value={v.manufacturer || ""} placeholder={v.name.split(" ")[0]?.toUpperCase() || "BRAND"} onChange={(e) => set("manufacturer", e.target.value.toUpperCase())} /></div>
            <div><label className={label}>Hero backdrop word (e.g. HIACE)</label><input className={input} value={v.backdropWord || ""} placeholder={(v.shortName || v.name).toUpperCase()} onChange={(e) => set("backdropWord", e.target.value.toUpperCase())} /></div>
            <div><label className={label}>Price unit</label><input className={input} value={v.priceUnit || ""} onChange={(e) => set("priceUnit", e.target.value)} placeholder="per day (indicative)" /></div>
            <div><label className={label}>Availability note</label><input className={input} value={v.availabilityNote} onChange={(e) => set("availabilityNote", e.target.value)} /></div>
          </div>
          <div><label className={label}>Description</label><textarea rows={4} className={input} value={v.description} onChange={(e) => set("description", e.target.value)} /></div>
          <div><label className={label}>Features (one per line)</label>
            <textarea rows={4} className={input} defaultValue={v.features.join("\n")} onBlur={(e) => set("features", e.target.value.split("\n").map((l) => l.trim()).filter(Boolean))} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={label}>Capacity</label><input className={input} value={v.specs.capacity} onChange={(e) => setSpec("capacity", e.target.value)} /></div>
            <div><label className={label}>Luggage</label><input className={input} value={v.specs.luggage} onChange={(e) => setSpec("luggage", e.target.value)} /></div>
            <div><label className={label}>Transmission</label>
              <select className={input} value={v.specs.transmission} onChange={(e) => setSpec("transmission", e.target.value as Vehicle["specs"]["transmission"])}>
                {["Automatic", "Manual", "CVT Hybrid"].map((o) => <option key={o}>{o}</option>)}</select></div>
            <div><label className={label}>Fuel type</label>
              <select className={input} value={v.specs.fuelType} onChange={(e) => setSpec("fuelType", e.target.value as Vehicle["specs"]["fuelType"])}>
                {["Petrol", "Diesel", "Hybrid"].map((o) => <option key={o}>{o}</option>)}</select></div>
            <div><label className={label}>A/C</label><input className={input} value={v.specs.ac} onChange={(e) => setSpec("ac", e.target.value)} /></div>
            <div><label className={label}>Driver option</label><input className={input} value={v.specs.driverOption} onChange={(e) => setSpec("driverOption", e.target.value)} placeholder="Self-Drive / Chauffeur Driven" /></div>
            <div><label className={label}>Year</label><input className={input} value={v.specs.year} onChange={(e) => setSpec("year", e.target.value)} /></div>
            <div><label className={label}>Color</label><input className={input} value={v.specs.color} onChange={(e) => setSpec("color", e.target.value)} /></div>
            <div>
              <label className={label}>Colour dot</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Colour dot"
                  className="h-9 w-12 cursor-pointer rounded-lg border border-border-soft bg-white p-0.5"
                  value={isHexColor(v.specs.swatch) ? v.specs.swatch : swatchFor(v.specs.color)}
                  onChange={(e) => setSpec("swatch", e.target.value)}
                />
                <span className="text-[11px] text-ink-muted">{isHexColor(v.specs.swatch) ? v.specs.swatch : "Automatic (from the colour name)"}</span>
                {isHexColor(v.specs.swatch) && (
                  <button type="button" onClick={() => setSpec("swatch", "")} className="text-[11px] font-semibold underline">Use automatic</button>
                )}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-ink-muted">Page address: {v.service === "rent-a-car" || v.service === "tourism" || v.service === "wedding-and-events" ? `/${v.service}/${v.slug}` : `/services/${v.service}`}</p>
        </div>
      )}
    </div>
  );
}
