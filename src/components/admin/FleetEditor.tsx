"use client";

import { useRef, useState } from "react";
import { Archive, Eye, EyeOff, ImagePlus, Plus, Star, Trash2, X } from "lucide-react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { cn, formatServiceName } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";

const input = "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm";
const label = "block text-[11px] font-semibold text-ink-muted";
const SERVICES: ServiceSlug[] = ["rent-a-car", "tourism", "wedding-and-events"];

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

async function uploadImages(files: FileList | File[]): Promise<string[]> {
  const fd = new FormData();
  Array.from(files).forEach((f) => fd.append("files", f));
  const res = await fetch("/api/admin/media", { method: "POST", body: fd });
  const json = (await res.json()) as { urls?: string[]; error?: string };
  if (!res.ok || !json.urls) throw new Error(json.error || "Upload failed.");
  return json.urls;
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
    tagline: "",
    description: "",
    startingPrice: "",
    priceUnit: "",
    availabilityNote: "Available for inquiry",
    featured: false,
    active: false, // hidden until photos and details are ready
    archived: false,
    image: "",
    galleryImages: [],
    features: [],
    specs: { capacity: "", transmission: "Automatic", fuelType: "Petrol", luggage: "", ac: "", driverOption: "", year: "", color: "" },
    order,
  };
}

export function FleetEditor({
  vehicles,
  onChange,
  onSave,
}: {
  vehicles: Vehicle[];
  onChange: (v: Vehicle[]) => void;
  onSave: (v: Vehicle[]) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [dirty, setDirty] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newService, setNewService] = useState<ServiceSlug>("rent-a-car");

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
    setExpanded(v.id);
    notify("info", "Vehicle added as Hidden. Add photos and details, then Save fleet.");
  }

  async function save() {
    // A vehicle needs a photo before it can be saved; main photo must be part of its gallery.
    const missing = vehicles.find((v) => !v.image);
    if (missing) return notify("error", `"${missing.name}" needs at least one photo.`);
    const cleaned = vehicles.map((v, i) => ({
      ...v,
      order: i + 1,
      galleryImages: v.galleryImages.includes(v.image) ? v.galleryImages : [v.image, ...v.galleryImages],
    }));
    if (await onSave(cleaned)) setDirty(false);
  }

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface px-5 pb-4 pt-5 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-8 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Vehicle Fleet Management</h1>
          <p className="mt-1 text-sm text-ink-muted">Add vehicles, upload or remove photos, edit details, and control visibility.</p>
        </div>
        <button
          type="button"
          onClick={save}
          className={cn("rounded-full px-5 py-2.5 text-xs font-semibold text-white", dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light")}
        >
          {dirty ? "Save fleet (unsaved changes)" : "Save fleet"}
        </button>
      </div>

      {/* Add vehicle */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-border-soft bg-white p-4">
        <div className="min-w-[200px] flex-1">
          <label className={label}>New vehicle name</label>
          <input className={input} value={newName} placeholder="e.g. Toyota Axio" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addVehicle()} />
        </div>
        <div>
          <label className={label}>Service</label>
          <select className={input} value={newService} onChange={(e) => setNewService(e.target.value as ServiceSlug)}>
            {SERVICES.map((s) => <option key={s} value={s}>{formatServiceName(s)}</option>)}
          </select>
        </div>
        <button type="button" onClick={addVehicle} className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Add vehicle</button>
      </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {vehicles.map((v) => (
          <FleetCard
            key={v.id}
            v={v}
            open={expanded === v.id}
            busy={busyId === v.id}
            onToggleOpen={() => setExpanded(expanded === v.id ? null : v.id)}
            onPatch={(fn) => patch(v.id, fn)}
            onAddPhotos={(f) => addPhotos(v.id, f)}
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
  v, open, busy, onToggleOpen, onPatch, onAddPhotos, onRemovePhoto, onDelete,
}: {
  v: Vehicle; open: boolean; busy: boolean;
  onToggleOpen: () => void;
  onPatch: (fn: (v: Vehicle) => Vehicle) => void;
  onAddPhotos: (f: FileList | null) => void;
  onRemovePhoto: (url: string) => void | Promise<void>;
  onDelete: () => void | Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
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
          <input className={cn(input, "font-bold")} value={v.name} onChange={(e) => onPatch((x) => ({ ...x, name: e.target.value, shortName: x.shortName === x.name ? e.target.value : x.shortName }))} />
          <div className="flex gap-2">
            <input className={cn(input, "w-1/2 !py-1 text-xs")} value={v.startingPrice || ""} placeholder="Price / Quote" onChange={(e) => set("startingPrice", e.target.value)} />
            <span className="inline-flex items-center rounded-lg bg-surface-alt px-2.5 py-1 text-[11px] font-semibold text-ink-muted">{formatServiceName(v.service)}</span>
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
                {SERVICES.map((s) => <option key={s} value={s}>{formatServiceName(s)}</option>)}
              </select></div>
            <div><label className={label}>Category label</label><input className={input} value={v.categoryLabel} onChange={(e) => set("categoryLabel", e.target.value)} /></div>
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
          </div>
          <p className="text-[11px] text-ink-muted">Page address: /{v.service === "rent-a-car" ? "rent-a-car" : v.service === "tourism" ? "tourism" : "wedding-and-events"}/{v.slug}</p>
        </div>
      )}
    </div>
  );
}
