"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ImagePlus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";

/** Same look as every other page header: pinned on desktop and, in a slim form, on phones. */
export const PAGE_HEAD =
  "sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8";

export const inputCls =
  "w-full rounded-xl border border-border-soft bg-white px-3 py-2.5 text-base lg:py-2 lg:text-sm";
export const labelCls = "mb-1 block text-xs font-semibold text-ink-muted";

/** Phone photos are 3-8 MB: shrink big ones before upload so edits work on mobile data. */
async function shrink(file: File): Promise<File> {
  if (file.size < 1_500_000 || !file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    // PNG/WebP may have a transparent background (vehicle cutouts, logos): keep it by shrinking to WebP, never JPEG.
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88));
    if (!blob || blob.type !== type || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + (type === "image/jpeg" ? ".jpg" : ".webp"), { type });
  } catch {
    return file;
  }
}

export async function uploadImages(files: FileList | File[]): Promise<string[]> {
  const fd = new FormData();
  for (const f of Array.from(files)) fd.append("files", await shrink(f));
  const res = await fetch("/api/admin/media", { method: "POST", body: fd });
  const json = (await res.json()) as { urls?: string[]; error?: string };
  if (!res.ok || !json.urls) throw new Error(json.error || "Upload failed.");
  return json.urls;
}

/** A photo with preview and a "Change photo" button that opens the phone camera roll / file picker. */
export function ImageField({
  label,
  value,
  onChange,
  aspect = "aspect-[4/3]",
  contain = false,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  aspect?: string;
  /** Show the whole picture (logos, transparent cutouts) instead of cropping it to fill. */
  contain?: boolean;
}) {
  const { notify } = useAdminUi();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const [url] = await uploadImages([files[0]]);
      onChange(url);
      notify("info", "Photo uploaded. Save the draft to keep it.");
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className={labelCls}>{label}</span>
      <div className="flex items-center gap-3">
        <div className={cn("w-28 shrink-0 overflow-hidden rounded-xl bg-surface-alt", aspect)}>
          {value && <img src={value} alt="" className={cn("h-full w-full", contain ? "object-contain" : "object-cover")} />}
        </div>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-bold hover:bg-surface-alt disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {busy ? "Uploading…" : "Change photo"}
          </button>
          <p className="mt-1 truncate text-[10px] text-ink-muted">{value}</p>
          <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        </div>
      </div>
    </div>
  );
}

/** One item per line. Commits on blur so typing never fights the cursor. */
export function LinesField({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  rows?: number;
  placeholder?: string;
}) {
  const [text, setText] = useState(value.join("\n"));
  useEffect(() => setText(value.join("\n")), [value]);
  return (
    <div>
      <label className={labelCls}>{label} <span className="font-normal">(one per line)</span></label>
      <textarea
        rows={rows}
        className={inputCls}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => onChange(text.split("\n").map((l) => l.trim()).filter(Boolean))}
      />
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  multiline,
  rows = 3,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {multiline ? (
        <textarea rows={rows} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <p className="mt-1 text-[11px] text-ink-muted">{hint}</p>}
    </div>
  );
}

/** Collapsible card so long lists stay short on a phone. */
export function Collapse({
  title,
  subtitle,
  thumb,
  open,
  onToggle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  thumb?: string;
  open: boolean;
  onToggle: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border-soft bg-white">
      <div className="flex items-center gap-3 p-3">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {thumb !== undefined && (
            <span className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
              {thumb && <img src={thumb} alt="" className="h-full w-full object-cover" />}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">{title || "Untitled"}</span>
            {subtitle && <span className="block truncate text-[11px] text-ink-muted">{subtitle}</span>}
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-muted transition", open && "rotate-180")} />
        </button>
        {actions}
      </div>
      {open && <div className="space-y-4 border-t border-border-soft p-4">{children}</div>}
    </div>
  );
}
