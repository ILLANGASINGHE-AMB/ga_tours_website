"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import type { TourismCard } from "@/types/cms";
import { cn, generateId } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { uploadImages } from "@/components/admin/shared";

const input =
  "w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-sm text-ink focus:border-forest focus:outline-none";
const label = "block text-[11px] font-semibold text-ink-muted";

export function TourismCardsEditor({
  cards,
  onChange,
  onSave,
  embedded = false,
}: {
  cards: TourismCard[];
  onChange: (next: TourismCard[]) => void;
  onSave: (next: TourismCard[], summary?: string) => Promise<boolean>;
  /** Inside the Tourism Page hub: no pinned header or negative margins, so nothing overlaps. */
  embedded?: boolean;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newTripType, setNewTripType] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const edit = (next: TourismCard[]) => {
    onChange(next.map((c, i) => ({ ...c, order: i + 1 })));
    setDirty(true);
  };

  const patch = (id: string, fn: (c: TourismCard) => TourismCard) =>
    edit(cards.map((c) => (c.id === id ? fn(c) : c)));

  function moveCard(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards];
    [next[idx], next[target]] = [next[target], next[idx]];
    edit(next);
  }

  function addCard() {
    const title = newTitle.trim();
    if (!title) return notify("error", "Enter a card title first.");
    const item: TourismCard = {
      id: generateId("tour-card"),
      title,
      tripType: newTripType.trim() || title,
      description: "",
      image: "",
      order: cards.length + 1,
    };
    edit([...cards, item]);
    setNewTitle("");
    setNewTripType("");
    setShowAdd(false);
    notify("info", `Card "${title}" added. Upload a photo, add a description, and click Save.`);
  }

  async function uploadPhoto(id: string, files: FileList | null) {
    if (!files?.length) return;
    setBusyId(id);
    try {
      const [url] = await uploadImages(files);
      patch(id, (c) => ({ ...c, image: url }));
      notify("info", `Photo uploaded. Click "Save tourism cards" to apply.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeCard(c: TourismCard) {
    const ok = await confirmDelete({
      title: `Delete "${c.title}"?`,
      message: "This card will be removed from Supabase and the /tourism page once saved.",
    });
    if (!ok) return;
    const next = cards.filter((x) => x.id !== c.id).map((x, i) => ({ ...x, order: i + 1 }));
    setSaving(true);
    try {
      if (await onSave(next, `Deleted tourism card "${c.title}".`)) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    const bad = cards.find((c) => !c.title.trim());
    if (bad) return notify("error", "Every card needs a title.");
    const cleaned = cards.map((c, i) => ({
      ...c,
      title: c.title.trim(),
      tripType: c.tripType.trim() || c.title.trim(),
      description: c.description.trim(),
      order: i + 1,
    }));
    setSaving(true);
    try {
      if (await onSave(cleaned, "Tourism cards saved and live.")) setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className={embedded ? "space-y-3" : "max-lg:contents lg:sticky lg:top-0 lg:z-30 lg:-mx-8 lg:-mt-8 lg:space-y-3 lg:border-b lg:border-border-soft lg:bg-surface lg:px-8 lg:pb-4 lg:pt-8"}>
        <div className={cn("flex items-center justify-between gap-3", !embedded && "max-lg:sticky max-lg:top-[var(--bar,2.75rem)] max-lg:z-30 max-lg:-mx-5 max-lg:-mt-5 max-lg:border-b max-lg:border-border-soft max-lg:bg-surface/95 max-lg:px-4 max-lg:py-2 max-lg:backdrop-blur sm:max-lg:-mx-8 sm:max-lg:px-8")}>
          <div className="min-w-0">
            <h1 className={cn("font-serif font-semibold leading-tight text-ink", embedded ? "text-lg" : "text-base sm:text-xl lg:text-3xl")}>
              Tourism Page Cards
            </h1>
            <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
              Manage the &ldquo;Your Journey, Your Way&rdquo; cards on /tourism (`public.tourism_cards`). Destination cards under &ldquo;Where Would You Like to Go?&rdquo; are managed in the Destinations tab.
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
            {saving ? "Saving…" : dirty ? <>Save tourism cards •<span className="hidden lg:inline"> (unsaved changes)</span></> : "Save tourism cards"}
          </button>
        </div>

        <div className="rounded-2xl border border-dashed border-border-soft bg-white">
          <button
            type="button"
            onClick={() => setShowAdd((o) => !o)}
            aria-expanded={showAdd}
            className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4" /> Add new card</span>
            <ChevronDown className={cn("h-4 w-4 text-ink-muted transition", showAdd && "rotate-180")} />
          </button>
          <div className={cn("grid grid-cols-1 gap-2.5 p-4 pt-2 sm:grid-cols-[1fr_1fr_auto] lg:pt-4", showAdd ? "grid" : "hidden lg:grid")}>
            <input
              className={cn(input, "py-2")}
              value={newTitle}
              placeholder="Card title, e.g. Safari Tours"
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCard()}
            />
            <input
              className={cn(input, "py-2")}
              value={newTripType}
              placeholder="Trip type label (optional)"
              onChange={(e) => setNewTripType(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCard()}
            />
            <button
              type="button"
              onClick={addCard}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-forest"
            >
              <Plus className="h-3.5 w-3.5" /> Add Card
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {cards.map((c, idx) => (
          <TourismCardRow
            key={c.id}
            card={c}
            canUp={idx > 0}
            canDown={idx < cards.length - 1}
            busy={busyId === c.id}
            onMoveUp={() => moveCard(idx, -1)}
            onMoveDown={() => moveCard(idx, 1)}
            onPatch={(fn) => patch(c.id, fn)}
            onUpload={(f) => uploadPhoto(c.id, f)}
            onDelete={() => removeCard(c)}
          />
        ))}
        {cards.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border-soft bg-white p-10 text-center text-sm text-ink-muted">
            No tourism cards yet. Add one above to display cards under &ldquo;Your Journey, Your Way&rdquo; on /tourism.
          </div>
        )}
      </div>
    </div>
  );
}

function TourismCardRow({
  card, canUp, canDown, busy, onMoveUp, onMoveDown, onPatch, onUpload, onDelete,
}: {
  card: TourismCard;
  canUp: boolean;
  canDown: boolean;
  busy: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onPatch: (fn: (c: TourismCard) => TourismCard) => void;
  onUpload: (f: FileList | null) => void;
  onDelete: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm">
      <div className="flex gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
          {card.image ? (
            <img src={card.image} alt={card.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-ink-muted">No photo</div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <label className={label}>Card Title</label>
            <input
              className={cn(input, "font-bold")}
              value={card.title}
              placeholder="e.g. Airport Transfers"
              onChange={(e) => onPatch((x) => ({ ...x, title: e.target.value }))}
            />
          </div>
          <div className="flex gap-2">
            <input
              className={cn(input, "flex-1 !py-1 text-xs")}
              value={card.tripType}
              placeholder="Inquiry Trip Type"
              onChange={(e) => onPatch((x) => ({ ...x, tripType: e.target.value }))}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-bold hover:bg-surface-alt disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" /> {busy ? "Uploading…" : card.image ? "Replace" : "Upload"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                onUpload(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-3">
        <label className={label}>Description</label>
        <textarea
          rows={2}
          className={cn(input, "text-xs text-ink-muted")}
          value={card.description}
          placeholder="Short description shown under the title"
          onChange={(e) => onPatch((x) => ({ ...x, description: e.target.value }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!canUp}
          onClick={onMoveUp}
          aria-label="Move card up"
          className="rounded-lg border border-border-soft bg-white p-1.5 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={!canDown}
          onClick={onMoveDown}
          aria-label="Move card down"
          className="rounded-lg border border-border-soft bg-white p-1.5 hover:bg-surface-alt disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>
    </div>
  );
}
