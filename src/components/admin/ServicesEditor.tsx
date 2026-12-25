"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Car,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  LayoutGrid,
  ListChecks,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { ServiceContent, ServiceInfoSection, Vehicle } from "@/types/cms";
import { cn, formatServiceName, generateId } from "@/lib/utils";
import { resolveServiceSections } from "@/lib/serviceDefaults";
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

function renameVehicleFields(v: Vehicle, nextName: string): Vehicle {
  const prevFirstWord = (v.name.trim().split(/\s+/)[0] || "").toUpperCase();
  const nextFirstWord = (nextName.trim().split(/\s+/)[0] || "").toUpperCase();
  const prevRest = (v.name.trim().split(/\s+/).slice(1).join(" ") || v.name.trim()).toUpperCase();
  const nextRest = (nextName.trim().split(/\s+/).slice(1).join(" ") || nextName.trim()).toUpperCase();

  const shouldSyncShort = !v.shortName || v.shortName === v.name;
  const shouldSyncMfg = !v.manufacturer || v.manufacturer.toUpperCase() === prevFirstWord;
  const shouldSyncBackdrop =
    !v.backdropWord ||
    v.backdropWord.toUpperCase() === v.name.trim().toUpperCase() ||
    v.backdropWord.toUpperCase() === (v.shortName || "").trim().toUpperCase() ||
    v.backdropWord.toUpperCase() === prevRest;

  return {
    ...v,
    name: nextName,
    shortName: shouldSyncShort ? nextName : v.shortName,
    manufacturer: shouldSyncMfg ? nextFirstWord : v.manufacturer,
    backdropWord: shouldSyncBackdrop ? nextRest.slice(0, 40) : v.backdropWord,
  };
}

function createBlankServiceVehicle(
  name: string,
  serviceSlug: string,
  fallbackImage: string,
  order: number,
  existingSlugs: Set<string>,
): Vehicle {
  const baseSlug = slugify(name) || "vehicle";
  let slug = baseSlug;
  for (let n = 2; existingSlugs.has(slug); n++) slug = `${baseSlug}-${n}`;
  const parts = name.trim().split(/\s+/);
  const manufacturer = (parts[0] || "GA TOURS").toUpperCase().slice(0, 40);
  const backdropWord = (parts.slice(1).join(" ") || parts[0] || name)
    .toUpperCase()
    .slice(0, 40);

  return {
    id: `veh-${slug}-${Date.now().toString(36)}`,
    slug,
    name: name.trim(),
    shortName: name.trim(),
    service: serviceSlug,
    categoryLabel: formatServiceName(serviceSlug),
    manufacturer,
    backdropWord,
    tagline: "",
    description: "",
    startingPrice: "Custom Quote",
    startingPriceForeign: "",
    priceUnit: "",
    availabilityNote: "Available for inquiry",
    featured: false,
    active: true,
    archived: false,
    image: fallbackImage,
    cutoutImage: "",
    galleryImages: fallbackImage ? [fallbackImage] : [],
    features: [],
    specs: {
      capacity: "4 Passengers",
      transmission: "Automatic",
      fuelType: "Petrol",
      luggage: "2–3 Bags",
      ac: "Air Conditioned",
      driverOption: serviceSlug === "rent-a-car" ? "Self-Drive" : "Chauffeur Driven",
      year: String(new Date().getFullYear()),
      color: "White",
    },
    order,
  };
}

type EditorSubTab = "details" | "sections" | "lists" | "vehicles";

export function ServicesEditor({
  services,
  vehicles,
  defaultWhatsapp = "+39 393 499 1100",
  onChange,
  onVehiclesChange,
  onSave,
  onSaveVehicles,
}: {
  services: ServiceContent[];
  vehicles: Vehicle[];
  defaultWhatsapp?: string;
  onChange: (next: ServiceContent[]) => void;
  onVehiclesChange: (next: Vehicle[]) => void;
  onSave: (next: ServiceContent[], summary?: string) => Promise<boolean>;
  onSaveVehicles: (next: Vehicle[], summary?: string) => Promise<boolean>;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [servicesDirty, setServicesDirty] = useState(false);
  const [vehiclesDirty, setVehiclesDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(services[0]?.slug ?? null);
  const [newTitle, setNewTitle] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const dirty = servicesDirty || vehiclesDirty;

  const editServices = (next: ServiceContent[]) => {
    onChange(next);
    setServicesDirty(true);
  };

  const editVehicles = (next: Vehicle[]) => {
    onVehiclesChange(next);
    setVehiclesDirty(true);
  };

  const patchService = (slug: string, fn: (s: ServiceContent) => ServiceContent) =>
    editServices(services.map((s) => (s.slug === slug ? fn(s) : s)));

  const patchVehicle = (id: string, fn: (v: Vehicle) => Vehicle) =>
    editVehicles(vehicles.map((v) => (v.id === id ? fn(v) : v)));

  async function addService() {
    const title = newTitle.trim();
    if (!title) return notify("error", "Enter a service title first.");
    const used = new Set(services.map((s) => s.slug));
    const base = slugify(title) || "service";
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;

    const item: ServiceContent = {
      slug,
      title,
      shortTitle: title.slice(0, 60),
      badge: "Custom Service",
      summary: `Explore our ${title.toLowerCase()} service across Sri Lanka.`,
      description: "",
      image: "",
      highlights: [],
      useCases: [],
      requirements: [],
      sections: [],
      whatsappNumber: defaultWhatsapp,
      ctaLabel: "Inquire on WhatsApp",
      href: `/services/${slug}`,
    };

    const next = [...services, item];
    setSaving(true);
    try {
      const ok = await onSave(next, `Added new service "${title}" to Supabase.`);
      if (ok) {
        setNewTitle("");
        setShowAdd(false);
        setExpanded(slug);
        setServicesDirty(false);
      }
    } finally {
      setSaving(false);
    }
  }

  function moveService(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= services.length) return;
    const next = [...services];
    [next[index], next[target]] = [next[target], next[index]];
    editServices(next);
  }

  async function uploadImageToTarget(
    key: string,
    files: FileList | null,
    applyUrl: (url: string) => void,
  ) {
    if (!files?.length) return;
    setBusyKey(key);
    try {
      const [url] = await uploadImages(files);
      applyUrl(url);
      notify("info", 'Photo uploaded. Click "Save changes" to publish.');
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeService(s: ServiceContent) {
    const ok = await confirmDelete({
      title: `Delete "${s.title}"?`,
      message: "This service will be permanently removed from Supabase and the public website.",
    });
    if (!ok) return;
    const next = services.filter((x) => x.slug !== s.slug);
    setSaving(true);
    try {
      if (await onSave(next, `Deleted service "${s.title}".`)) {
        setServicesDirty(false);
        if (expanded === s.slug) setExpanded(next[0]?.slug ?? null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveAll() {
    const badService = services.find((s) => !s.title.trim());
    if (badService) return notify("error", "Every service needs a title.");

    const badVehicle = vehicles.find((v) => !v.name.trim());
    if (badVehicle) return notify("error", "Every vehicle needs a name.");

    const cleanedServices = services.map((s) => ({
      ...s,
      title: s.title.trim(),
      shortTitle: (s.shortTitle || s.title).trim(),
      badge: (s.badge || "").trim(),
      summary: (s.summary || "").trim(),
      description: (s.description || "").trim(),
      highlights: (s.highlights || []).map((x) => x.trim()).filter(Boolean),
      useCases: (s.useCases || []).map((x) => x.trim()).filter(Boolean),
      requirements: (s.requirements || []).map((x) => x.trim()).filter(Boolean),
      sections: (s.sections ?? resolveServiceSections(s.slug, s.sections))
        .map((sec) => ({
          ...sec,
          id: sec.id || generateId("sec"),
          title: sec.title.trim(),
          description: (sec.description || "").trim(),
          image: sec.image || "",
          points: (sec.points || []).map((p) => p.trim()).filter(Boolean),
        }))
        .filter((sec) => sec.title.length > 0),
      href: s.href?.startsWith("/") ? s.href.trim() : `/services/${s.slug}`,
    }));

    const cleanedVehicles = vehicles.map((v, i) => {
      const mainImg = v.image || v.cutoutImage || "";
      return {
        ...v,
        name: v.name.trim(),
        shortName: (v.shortName || v.name).trim(),
        image: mainImg,
        cutoutImage: v.cutoutImage || "",
        order: i + 1,
        galleryImages: mainImg
          ? v.galleryImages.includes(mainImg)
            ? v.galleryImages
            : [mainImg, ...v.galleryImages]
          : v.galleryImages,
      };
    });

    setSaving(true);
    try {
      let okServices = true;
      let okVehicles = true;

      if (servicesDirty || !vehiclesDirty) {
        okServices = await onSave(cleanedServices, "Services & section details saved to Supabase.");
        if (okServices) setServicesDirty(false);
      }

      if (vehiclesDirty) {
        okVehicles = await onSaveVehicles(cleanedVehicles, "Service vehicles saved to Supabase.");
        if (okVehicles) setVehiclesDirty(false);
      }

      if (okServices && okVehicles) {
        setServicesDirty(false);
        setVehiclesDirty(false);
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
              Services Management
            </h1>
            <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
              Add, edit, or delete services, their section information, and assigned vehicles in Supabase.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={saveAll}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition disabled:opacity-60 lg:px-5 lg:py-2.5",
              dirty ? "bg-accent-dark" : "bg-forest hover:bg-forest-light",
            )}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving
              ? "Saving…"
              : dirty
                ? (
                  <>
                    Save changes •<span className="hidden lg:inline"> (unsaved)</span>
                  </>
                )
                : "Save services"}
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
              <Plus className="h-4 w-4" /> Add new service
            </span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div
            className={cn(
              "flex flex-wrap items-end gap-3 p-4 pt-2 lg:flex lg:pt-4",
              showAdd ? "flex" : "hidden lg:flex",
            )}
          >
            <div className="min-w-[220px] flex-1">
              <label className={cn(label, "hidden lg:block")}>New service title</label>
              <input
                className={cn(input, "py-2")}
                value={newTitle}
                placeholder="e.g. Airport Transfers, Chauffeur Hire, Corporate Shuttle"
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addService();
                  }
                }}
              />
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void addService()}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-forest disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Service
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {services.map((s, idx) => {
          const isExpanded = expanded === s.slug;
          const serviceVehicles = vehicles.filter((v) => v.service === s.slug);

          return (
            <ServiceCard
              key={s.slug}
              s={s}
              index={idx}
              total={services.length}
              allServices={services}
              serviceVehicles={serviceVehicles}
              allVehicles={vehicles}
              open={isExpanded}
              busyKey={busyKey}
              onToggle={() => setExpanded(isExpanded ? null : s.slug)}
              onMove={(delta) => moveService(idx, delta)}
              onPatch={(fn) => patchService(s.slug, fn)}
              onPatchVehicle={patchVehicle}
              onAddVehicle={(name) => {
                const v = createBlankServiceVehicle(
                  name,
                  s.slug,
                  s.image || "",
                  vehicles.length + 1,
                  new Set(vehicles.map((x) => x.slug)),
                );
                editVehicles([...vehicles, v]);
                notify("info", `Added "${v.name}" to ${s.title}. Click "Save changes" to save to Supabase.`);
              }}
              onDeleteVehicle={async (v) => {
                const ok = await confirmDelete({
                  title: `Delete vehicle "${v.name}"?`,
                  message: "It will be removed from Supabase once you click Save changes.",
                });
                if (ok) editVehicles(vehicles.filter((x) => x.id !== v.id));
              }}
              onUploadImage={uploadImageToTarget}
              onDelete={() => void removeService(s)}
            />
          );
        })}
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
  s,
  index,
  total,
  allServices,
  serviceVehicles,
  allVehicles,
  open,
  busyKey,
  onToggle,
  onMove,
  onPatch,
  onPatchVehicle,
  onAddVehicle,
  onDeleteVehicle,
  onUploadImage,
  onDelete,
}: {
  s: ServiceContent;
  index: number;
  total: number;
  allServices: ServiceContent[];
  serviceVehicles: Vehicle[];
  allVehicles: Vehicle[];
  open: boolean;
  busyKey: string | null;
  onToggle: () => void;
  onMove: (delta: -1 | 1) => void;
  onPatch: (fn: (s: ServiceContent) => ServiceContent) => void;
  onPatchVehicle: (id: string, fn: (v: Vehicle) => Vehicle) => void;
  onAddVehicle: (name: string) => void;
  onDeleteVehicle: (v: Vehicle) => void | Promise<void>;
  onUploadImage: (key: string, files: FileList | null, applyUrl: (url: string) => void) => Promise<void>;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [subTab, setSubTab] = useState<EditorSubTab>("sections");
  const [newVehicleName, setNewVehicleName] = useState("");
  const [newSectionTitle, setNewSectionTitle] = useState("");

  // Hydrate default sections if the service has built-in defaults not yet saved to DB
  const sections: ServiceInfoSection[] =
    Array.isArray(s.sections) ? s.sections : resolveServiceSections(s.slug, s.sections);

  const updateSections = (next: ServiceInfoSection[]) =>
    onPatch((x) => ({ ...x, sections: next }));

  const patchSection = (id: string, fn: (sec: ServiceInfoSection) => ServiceInfoSection) =>
    updateSections(sections.map((sec) => (sec.id === id ? fn(sec) : sec)));

  const moveSection = (secIdx: number, delta: -1 | 1) => {
    const target = secIdx + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    [next[secIdx], next[target]] = [next[target], next[secIdx]];
    updateSections(next);
  };

  const addSection = () => {
    const title = newSectionTitle.trim() || `Section ${sections.length + 1}`;
    const item: ServiceInfoSection = {
      id: generateId("sec"),
      title,
      description: "",
      image: "",
      points: [],
    };
    updateSections([...sections, item]);
    setNewSectionTitle("");
  };

  const unassignedVehicles = allVehicles.filter((v) => v.service !== s.slug);

  return (
    <div
      className={cn(
        "rounded-2xl border border-border-soft bg-white p-5 shadow-sm transition",
        open && "lg:col-span-2 ring-1 ring-accent/25",
      )}
    >
      {/* Top summary row */}
      <div className="flex flex-wrap gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
          {s.image ? (
            <img src={s.image} alt={s.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">
              No photo
            </div>
          )}
        </div>
        <div className="min-w-[200px] flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <input
              className={cn(input, "font-bold")}
              value={s.title}
              placeholder="Service title"
              onChange={(e) => onPatch((x) => ({ ...x, title: e.target.value }))}
            />
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMove(-1)}
                aria-label="Move service up"
                className="rounded-lg border border-border-soft p-1.5 text-ink-muted hover:bg-surface-alt hover:text-ink disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={index === total - 1}
                onClick={() => onMove(1)}
                aria-label="Move service down"
                className="rounded-lg border border-border-soft p-1.5 text-ink-muted hover:bg-surface-alt hover:text-ink disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              className={cn(input, "min-w-[140px] flex-1 !py-1 text-xs")}
              value={s.badge}
              placeholder="Badge (e.g. Self-Drive Economy)"
              onChange={(e) => onPatch((x) => ({ ...x, badge: e.target.value }))}
            />
            <button
              type="button"
              disabled={busyKey === `svc-${s.slug}`}
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" />{" "}
              {busyKey === `svc-${s.slug}` ? "Uploading…" : s.image ? "Replace" : "Upload"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                void onUploadImage(`svc-${s.slug}`, e.target.files, (url) =>
                  onPatch((x) => ({ ...x, image: url })),
                );
                e.target.value = "";
              }}
            />
            {s.image && (
              <button
                type="button"
                aria-label="Remove cover image"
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
        placeholder="Short summary shown on cards and menus"
        onChange={(e) => onPatch((x) => ({ ...x, summary: e.target.value }))}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition",
            open
              ? "border-ink bg-ink text-white"
              : "border-border-soft bg-white text-ink hover:bg-surface-alt",
          )}
        >
          {open ? "Close editor" : "Edit sections, details & vehicles"}
        </button>
        <span className="rounded-full bg-surface-alt px-2.5 py-1 text-[11px] font-medium text-ink-muted">
          {sections.length} section{sections.length === 1 ? "" : "s"}
        </span>
        <span className="rounded-full bg-surface-alt px-2.5 py-1 text-[11px] font-medium text-ink-muted">
          {serviceVehicles.length} vehicle{serviceVehicles.length === 1 ? "" : "s"}
        </span>
        <span className="text-[11px] text-ink-muted">{s.href}</span>
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>

      {/* Expanded workspace */}
      {open && (
        <div className="mt-5 space-y-5 border-t border-border-soft pt-5">
          {/* Sub-navigation tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "sections", label: `Information Sections (${sections.length})`, icon: LayoutGrid },
                { id: "vehicles", label: `Vehicles (${serviceVehicles.length})`, icon: Car },
                { id: "lists", label: "Highlights & Lists", icon: ListChecks },
                { id: "details", label: "Service Settings", icon: FileText },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                    subTab === t.id
                      ? "bg-forest text-white shadow-xs"
                      : "border border-border-soft bg-surface/60 text-ink-muted hover:text-ink",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: INFORMATION SECTIONS (Add / Edit / Delete / Reorder cards & bands) */}
          {subTab === "sections" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-border-soft bg-surface/50 p-3.5">
                <div className="min-w-[200px] flex-1">
                  <label className={label}>Add new information section inside {s.title}</label>
                  <input
                    className={cn(input, "mt-1")}
                    value={newSectionTitle}
                    placeholder="Section heading (e.g. Airport Meet & Greet, Bridal Styling)"
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSection();
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-forest"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Section
                </button>
              </div>

              {sections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-soft p-6 text-center text-xs text-ink-muted">
                  No information sections yet. Add a section above to display rich info cards, highlights, and photos on this service page.
                </p>
              ) : (
                <div className="space-y-4">
                  {sections.map((sec, secIdx) => (
                    <ServiceSectionItemEditor
                      key={sec.id}
                      sec={sec}
                      idx={secIdx}
                      total={sections.length}
                      busy={busyKey === `sec-${sec.id}`}
                      onMove={(delta) => moveSection(secIdx, delta)}
                      onPatch={(fn) => patchSection(sec.id, fn)}
                      onDelete={() => updateSections(sections.filter((x) => x.id !== sec.id))}
                      onUpload={(files) =>
                        onUploadImage(`sec-${sec.id}`, files, (url) =>
                          patchSection(sec.id, (prev) => ({ ...prev, image: url })),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VEHICLES IN THIS SERVICE (Rename / Edit / Add / Reassign / Delete) */}
          {subTab === "vehicles" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-border-soft bg-surface/50 p-3.5">
                <div className="min-w-[200px] flex-1">
                  <label className={label}>Add new vehicle to {s.title}</label>
                  <input
                    className={cn(input, "mt-1")}
                    value={newVehicleName}
                    placeholder="Vehicle name (e.g. Toyota KDH High Roof)"
                    onChange={(e) => setNewVehicleName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newVehicleName.trim()) {
                        e.preventDefault();
                        onAddVehicle(newVehicleName.trim());
                        setNewVehicleName("");
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newVehicleName.trim()) return;
                    onAddVehicle(newVehicleName.trim());
                    setNewVehicleName("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-forest"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Vehicle
                </button>
              </div>

              {serviceVehicles.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-soft p-6 text-center text-xs text-ink-muted">
                  No vehicles assigned to {s.title} yet. Add a new vehicle above or move an existing vehicle here below.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {serviceVehicles.map((v) => (
                    <ServiceVehicleRow
                      key={v.id}
                      v={v}
                      allServices={allServices}
                      busy={busyKey === `veh-${v.id}`}
                      onPatch={(fn) => onPatchVehicle(v.id, fn)}
                      onDelete={() => void onDeleteVehicle(v)}
                      onUpload={(files) =>
                        onUploadImage(`veh-${v.id}`, files, (url) =>
                          onPatchVehicle(v.id, (prev) => ({
                            ...prev,
                            image: url,
                            galleryImages: prev.galleryImages.includes(url)
                              ? prev.galleryImages
                              : [url, ...prev.galleryImages],
                          })),
                        )
                      }
                    />
                  ))}
                </div>
              )}

              {unassignedVehicles.length > 0 && (
                <div className="rounded-xl border border-border-soft bg-surface/40 p-3.5">
                  <p className={label}>Assign an existing vehicle from another service</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unassignedVehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => onPatchVehicle(v.id, (prev) => ({ ...prev, service: s.slug }))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-3 py-1 text-xs font-medium text-ink hover:border-forest hover:text-forest"
                      >
                        <Plus className="h-3 w-3" />
                        {v.name}
                        <span className="text-[10px] text-ink-muted">
                          ({formatServiceName(v.service)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HIGHLIGHTS, USE CASES & REQUIREMENTS (Structured editable lists) */}
          {subTab === "lists" && (
            <div className="grid gap-5 lg:grid-cols-3">
              <EditableStringList
                title="Highlights"
                placeholder="Add a key highlight…"
                items={s.highlights || []}
                onChange={(highlights) => onPatch((x) => ({ ...x, highlights }))}
              />
              <EditableStringList
                title="Use Cases / Services Offered"
                placeholder="Add a use case…"
                items={s.useCases || []}
                onChange={(useCases) => onPatch((x) => ({ ...x, useCases }))}
              />
              <EditableStringList
                title="Requirements / Conditions"
                placeholder="Add a requirement…"
                items={s.requirements || []}
                onChange={(requirements) => onPatch((x) => ({ ...x, requirements }))}
              />
            </div>
          )}

          {/* TAB 4: CORE SERVICE DETAILS & LINKS */}
          {subTab === "details" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={label}>Short title (navigation menu)</label>
                  <input
                    className={input}
                    value={s.shortTitle}
                    onChange={(e) => onPatch((x) => ({ ...x, shortTitle: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={label}>WhatsApp number</label>
                  <input
                    className={input}
                    value={s.whatsappNumber}
                    onChange={(e) => onPatch((x) => ({ ...x, whatsappNumber: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={label}>CTA button label</label>
                  <input
                    className={input}
                    value={s.ctaLabel}
                    onChange={(e) => onPatch((x) => ({ ...x, ctaLabel: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={label}>Page URL path</label>
                  <input
                    className={input}
                    value={s.href}
                    onChange={(e) => onPatch((x) => ({ ...x, href: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className={label}>Full description</label>
                <textarea
                  rows={4}
                  className={input}
                  value={s.description}
                  placeholder="Detailed description displayed on the service page"
                  onChange={(e) => onPatch((x) => ({ ...x, description: e.target.value }))}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ServiceSectionItemEditor({
  sec,
  idx,
  total,
  busy,
  onMove,
  onPatch,
  onDelete,
  onUpload,
}: {
  sec: ServiceInfoSection;
  idx: number;
  total: number;
  busy: boolean;
  onMove: (delta: -1 | 1) => void;
  onPatch: (fn: (sec: ServiceInfoSection) => ServiceInfoSection) => void;
  onDelete: () => void;
  onUpload: (files: FileList | null) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const points = sec.points || [];

  return (
    <div className="rounded-xl border border-border-soft bg-surface/40 p-4 space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-white border border-border-soft">
          {sec.image ? (
            <img src={sec.image} alt={sec.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-ink-muted">
              No image
            </div>
          )}
        </div>
        <div className="min-w-[200px] flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <input
              className={cn(input, "font-semibold")}
              value={sec.title}
              placeholder="Section title"
              onChange={(e) => onPatch((prev) => ({ ...prev, title: e.target.value }))}
            />
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => onMove(-1)}
              aria-label="Move section up"
              className="rounded-lg border border-border-soft bg-white p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={idx === total - 1}
              onClick={() => onMove(1)}
              aria-label="Move section down"
              className="rounded-lg border border-border-soft bg-white p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete section"
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-semibold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3 w-3" /> {busy ? "Uploading…" : sec.image ? "Replace photo" : "Upload photo"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                void onUpload(e.target.files);
                e.target.value = "";
              }}
            />
            {sec.image && (
              <button
                type="button"
                onClick={() => onPatch((prev) => ({ ...prev, image: "" }))}
                className="text-[11px] font-semibold text-red-600 hover:underline"
              >
                Remove photo
              </button>
            )}
          </div>
        </div>
      </div>

      <textarea
        rows={2}
        className={input}
        value={sec.description}
        placeholder="Section description"
        onChange={(e) => onPatch((prev) => ({ ...prev, description: e.target.value }))}
      />

      <EditableStringList
        title="Bullet points (optional)"
        placeholder="Add a bullet point…"
        items={points}
        compact
        onChange={(nextPoints) => onPatch((prev) => ({ ...prev, points: nextPoints }))}
      />
    </div>
  );
}

function ServiceVehicleRow({
  v,
  allServices,
  busy,
  onPatch,
  onDelete,
  onUpload,
}: {
  v: Vehicle;
  allServices: ServiceContent[];
  busy: boolean;
  onPatch: (fn: (v: Vehicle) => Vehicle) => void;
  onDelete: () => void;
  onUpload: (files: FileList | null) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-xl border border-border-soft bg-surface/40 p-3.5 space-y-2.5">
      <div className="flex items-start gap-3">
        <div className="relative h-16 w-22 shrink-0 overflow-hidden rounded-lg bg-white border border-border-soft">
          {v.image ? (
            <img src={v.image} alt={v.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-ink-muted">
              No photo
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <label className={label}>Vehicle name</label>
          <input
            className={cn(input, "font-bold")}
            value={v.name}
            placeholder="Vehicle name"
            onChange={(e) => onPatch((prev) => renameVehicleFields(prev, e.target.value))}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label}>Brand eyebrow</label>
          <input
            className={cn(input, "!py-1 text-xs")}
            value={v.manufacturer || ""}
            placeholder="e.g. TOYOTA"
            onChange={(e) =>
              onPatch((prev) => ({ ...prev, manufacturer: e.target.value.toUpperCase() }))
            }
          />
        </div>
        <div>
          <label className={label}>Hero backdrop title</label>
          <input
            className={cn(input, "!py-1 text-xs")}
            value={v.backdropWord || ""}
            placeholder="e.g. HIACE"
            onChange={(e) =>
              onPatch((prev) => ({ ...prev, backdropWord: e.target.value.toUpperCase() }))
            }
          />
        </div>
        <div>
          <label className={label}>Local Price</label>
          <input
            className={cn(input, "!py-1 text-xs")}
            value={v.startingPrice || ""}
            placeholder="e.g. LKR 4,500"
            onChange={(e) => onPatch((prev) => ({ ...prev, startingPrice: e.target.value }))}
          />
        </div>
        <div>
          <label className={label}>Foreign Price</label>
          <input
            className={cn(input, "!py-1 text-xs")}
            value={v.startingPriceForeign || ""}
            placeholder="e.g. USD 35 or LKR 7,500"
            onChange={(e) =>
              onPatch((prev) => ({ ...prev, startingPriceForeign: e.target.value }))
            }
          />
        </div>
        <div className="col-span-2">
          <label className={label}>Assigned Service</label>
          <select
            className={cn(input, "!py-1 text-xs")}
            value={v.service}
            onChange={(e) => onPatch((prev) => ({ ...prev, service: e.target.value }))}
          >
            {allServices.map((svc) => (
              <option key={svc.slug} value={svc.slug}>
                {svc.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <input
        className={cn(input, "!py-1 text-xs")}
        value={v.tagline}
        placeholder="Short vehicle tagline"
        onChange={(e) => onPatch((prev) => ({ ...prev, tagline: e.target.value }))}
      />

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onPatch((prev) => ({ ...prev, active: !prev.active }))}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            v.active
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-border-soft bg-white text-ink-muted",
          )}
        >
          {v.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {v.active ? "Active" : "Hidden"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-surface-alt"
        >
          <ImagePlus className="h-3 w-3" /> {busy ? "Uploading…" : v.image ? "Replace photo" : "Add photo"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            void onUpload(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>
    </div>
  );
}

function EditableStringList({
  title,
  placeholder,
  items,
  compact = false,
  onChange,
}: {
  title: string;
  placeholder: string;
  items: string[];
  compact?: boolean;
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
    <div className={cn("space-y-2", !compact && "rounded-xl border border-border-soft bg-surface/40 p-3.5")}>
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
              aria-label="Remove item"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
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
