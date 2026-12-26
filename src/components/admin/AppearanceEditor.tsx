"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Palette, Rocket, RotateCcw, Trash2, Plus, Undo2 } from "lucide-react";
import type { SiteConfig, SiteConfigState, ThemeColors } from "@/types/cms";
import { DEFAULT_SITE_CONFIG } from "@/lib/siteConfig";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import { ImageField } from "@/components/admin/shared";

const COLOR_LABELS: Record<keyof ThemeColors, string> = {
  ink: "Text (main)",
  inkMuted: "Text (muted)",
  surface: "Page background",
  surfaceCard: "Cards",
  surfaceAlt: "Alt background",
  borderSoft: "Borders",
  accent: "Accent / buttons",
  accentDark: "Accent (hover)",
  accentSoft: "Accent (soft)",
  forest: "Brand color",
  forestLight: "Brand (light)",
  whatsapp: "WhatsApp button",
};

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const input = "w-full rounded-lg border border-border-soft bg-white px-3 py-2 text-sm";
const card = "rounded-2xl border border-border-soft bg-white p-5";

export function AppearanceEditor() {
  const { notify, confirmDelete, beginSave, finishSave } = useAdminUi();
  const [state, setState] = useState<SiteConfigState | null>(null);
  const [form, setForm] = useState<SiteConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const revisionRef = useRef(0);

  async function call(init?: RequestInit) {
    // Send the revision this editor started from, so the server can refuse to overwrite someone else's edit.
    const res = await fetch("/api/admin/site-config", {
      ...init,
      headers: { "Content-Type": "application/json", "X-Base-Revision": String(revisionRef.current) },
    });
    const json = (await res.json()) as { siteConfig?: SiteConfigState; error?: string; revision?: number };
    if (typeof json.revision === "number") revisionRef.current = json.revision;
    if (!res.ok || !json.siteConfig) {
      notify("error", json.error || "Request failed.");
      return null;
    }
    setState(json.siteConfig);
    return json.siteConfig;
  }

  useEffect(() => {
    call().then((s) => s && setForm(structuredClone(s.draft ?? s.published)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const warnings = useMemo(() => {
    if (!form) return [];
    const t = form.theme;
    const pairs: [string, string, string][] = [
      ["Text on page background", t.ink, t.surface],
      ["Text on cards", t.ink, t.surfaceCard],
      ["Muted text on page background", t.inkMuted, t.surface],
    ];
    return pairs.filter(([, a, b]) => contrast(a, b) < 4.5).map(([n, a, b]) => `${n}: contrast ${contrast(a, b).toFixed(1)}:1 (needs 4.5:1)`);
  }, [form]);

  if (!form || !state) return <p className="text-sm text-ink-muted">Loading appearance…</p>;

  const update = (fn: (draft: SiteConfig) => void) => {
    const next = structuredClone(form);
    fn(next);
    setForm(next);
    setDirty(true);
  };

  async function run(label: string, fn: () => Promise<boolean>) {
    setBusy(true);
    beginSave("Saving appearance…");
    let ok = false;
    try {
      ok = await fn();
    } finally {
      setBusy(false);
    }
    finishSave(ok, ok ? (label || "Saved") : "Could not save");
    if (ok && label) notify("success", label);
  }

  const saveDraft = () =>
    run("Draft saved (not live yet).", async () => {
      const s = await call({ method: "PUT", body: JSON.stringify(form) });
      if (s) setDirty(false);
      return Boolean(s);
    });
  const action = (a: string, msg: string, reload = true) =>
    run(msg, async () => {
      const s = await call({ method: "POST", body: JSON.stringify({ action: a }) });
      if (s && reload) {
        setForm(structuredClone(s.draft ?? s.published));
        setDirty(false);
      }
      return Boolean(s);
    });
  const hasDraft = Boolean(state.draft);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
        <div className="min-w-0">
          <h1 className="font-serif text-base font-semibold leading-tight sm:text-xl lg:text-2xl">Appearance</h1>
          <p className="truncate text-[11px] text-ink-muted sm:whitespace-normal sm:text-xs lg:text-sm">
            Colors, loading screen and branding. Changes stay in a draft until you publish.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:text-xs", dirty ? "bg-amber-200" : hasDraft ? "bg-sky-200" : "bg-emerald-200")}>
            {dirty ? "Unsaved" : hasDraft ? "Draft saved" : "Live"}
          </span>
          {dirty && (
            <button type="button" disabled={busy} onClick={saveDraft} className="rounded-full bg-accent-dark px-3.5 py-1.5 text-xs font-bold text-white lg:hidden">
              Save
            </button>
          )}
        </div>
      </div>

      <div className={cn(card, "flex flex-wrap gap-2")}>
        <button disabled={busy || !dirty} onClick={saveDraft} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Save draft</button>
        <button
          disabled={busy || !hasDraft || dirty}
          onClick={async () => {
            await action("preview-on", "", false);
            window.open("/", "_blank");
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"
        ><Eye className="h-3.5 w-3.5" /> Preview draft on site</button>
        <button disabled={busy} onClick={() => action("preview-off", "Preview turned off.", false)} className="rounded-lg border border-border-soft px-4 py-2 text-xs font-bold">Stop previewing</button>
        <button disabled={busy || !hasDraft || dirty} onClick={() => action("publish", "Changes published to the live site.")} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-40"><Rocket className="h-3.5 w-3.5" /> Publish</button>
        <button disabled={busy || !hasDraft} onClick={async () => { if (await confirmDelete({ title: "Discard this draft?", message: "Your unpublished appearance changes will be lost.", confirmLabel: "Discard" })) action("discard", "Draft discarded."); }} className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /> Discard draft</button>
        <button disabled={busy || !state.previous} onClick={() => action("rollback", "Live site rolled back to the previous version.")} className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"><Undo2 className="h-3.5 w-3.5" /> Roll back live</button>
        <p className="w-full text-[11px] text-ink-muted">Save the draft first, then preview it, then publish. Last published {new Date(state.publishedAt).toLocaleString()}.</p>
      </div>

      {/* Colors */}
      <section className={card}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold"><Palette className="h-4 w-4" /> Theme colors</h2>
          <button onClick={() => update((d) => { d.theme = structuredClone(DEFAULT_SITE_CONFIG.theme); })} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"><RotateCcw className="h-3 w-3" /> Reset colors</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(COLOR_LABELS) as (keyof ThemeColors)[]).map((k) => (
            <label key={k} className="flex items-center gap-3 text-xs font-semibold">
              <input type="color" value={form.theme[k]} onChange={(e) => update((d) => { d.theme[k] = e.target.value; })} className="h-9 w-11 cursor-pointer rounded border border-border-soft" />
              <span className="flex-1">{COLOR_LABELS[k]}<span className="block font-mono text-[10px] font-normal text-ink-muted">{form.theme[k]}</span></span>
            </label>
          ))}
        </div>
        {warnings.length > 0 && (
          <ul className="mt-4 space-y-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            {warnings.map((w) => <li key={w}>⚠ {w}</li>)}
          </ul>
        )}
        <div className="mt-4 rounded-xl p-4 text-sm" style={{ background: form.theme.surface, color: form.theme.ink, border: `1px solid ${form.theme.borderSoft}` }}>
          <strong>Live mini-preview</strong>
          <p style={{ color: form.theme.inkMuted }}>Muted text sits here.</p>
          <span className="mt-2 inline-block rounded-lg px-3 py-1.5 text-xs font-bold text-white" style={{ background: form.theme.accent }}>Book now</span>
        </div>
        <p className="mt-3 text-[11px] text-ink-muted">Some decorative gradients and image overlays still use fixed colors and will move to this theme in later steps.</p>
      </section>

      {/* Splash */}
      <section className={card}>
        <h2 className="mb-4 font-semibold">Loading screen</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.splash.enabled} onChange={(e) => update((d) => { d.splash.enabled = e.target.checked; })} /> Show loading screen on page load &amp; refresh</label>
          <label className="text-xs font-semibold">Duration (seconds)
            <input type="number" min={1.5} max={15} step={0.5} className={input} value={form.splash.durationMs / 1000} onChange={(e) => update((d) => { d.splash.durationMs = Math.round(Number(e.target.value) * 1000); })} />
          </label>
          <label className="text-xs font-semibold">Small top text<input className={input} value={form.splash.eyebrow} onChange={(e) => update((d) => { d.splash.eyebrow = e.target.value; })} /></label>
          <label className="text-xs font-semibold">Big word<input className={input} value={form.splash.wordmark} onChange={(e) => update((d) => { d.splash.wordmark = e.target.value; })} /></label>
          <label className="text-xs font-semibold">Bottom text<input className={input} value={form.splash.footerPrefix} onChange={(e) => update((d) => { d.splash.footerPrefix = e.target.value; })} /></label>
        </div>
        <div className="mt-3 max-w-md">
          <ImageField label="Logo" aspect="aspect-square" value={form.splash.logo} onChange={(v) => update((d) => { d.splash.logo = v; })} />
        </div>
        <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide">Photo slides ({form.splash.slides.length}/8)</h3>
        <div className="space-y-2">
          {form.splash.slides.map((s, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-border-soft p-3">
              <ImageField label={`Photo ${i + 1}`} value={s.src} onChange={(v) => update((d) => { d.splash.slides[i].src = v; })} />
              <div className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input className={input} placeholder="Place name" value={s.name} onChange={(e) => update((d) => { d.splash.slides[i].name = e.target.value; })} />
              <input className={input} placeholder="Region" value={s.region} onChange={(e) => update((d) => { d.splash.slides[i].region = e.target.value; })} />
              <button disabled={form.splash.slides.length <= 1} onClick={async () => { if (await confirmDelete({ title: "Delete this slide?", message: s.name ? `"${s.name}" will be removed from the loading screen.` : undefined })) update((d) => { d.splash.slides.splice(i, 1); }); }} className="p-2 text-red-600 disabled:opacity-30" aria-label="Remove slide"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
        <button disabled={form.splash.slides.length >= 8} onClick={() => update((d) => { d.splash.slides.push({ src: "/images/hero-sri-lanka.jpg", name: "", region: "" }); })} className="mt-3 inline-flex items-center gap-1 text-xs font-bold"><Plus className="h-3.5 w-3.5" /> Add slide</button>
        <p className="mt-3 text-[11px] text-ink-muted">Splash shows on page load, browser refresh, and language changes.</p>
      </section>

      {/* Branding */}
      <section className={card}>
        <h2 className="mb-4 font-semibold">Branding</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <ImageField label="Logo" aspect="aspect-square" value={form.branding.logo} onChange={(v) => update((d) => { d.branding.logo = v; })} />
          <ImageField label="Favicon (browser tab icon)" aspect="aspect-square" value={form.branding.favicon} onChange={(v) => update((d) => { d.branding.favicon = v; })} />
        </div>
        <p className="mt-3 text-[11px] text-ink-muted">Use a square PNG for the favicon. Photos upload from your phone or computer (JPG, PNG or WebP).</p>
      </section>
    </div>
  );
}
