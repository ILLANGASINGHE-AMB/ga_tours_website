"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, Trash2, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Kind = "success" | "error" | "info";
type SavePhase = "idle" | "saving" | "saved" | "error";
interface ToastItem { id: number; kind: Kind; message: string }
interface ConfirmOptions { title: string; message?: string; confirmLabel?: string }

interface AdminUiApi {
  notify: (kind: Kind, message: string) => void;
  /** Resolves true only if the user clicks the confirm button. */
  confirmDelete: (opts: ConfirmOptions) => Promise<boolean>;
  /** Trigger the global saving animation overlay/bar. */
  beginSave: (label?: string) => void;
  /** Transition the saving animation to checkmark ("Saved!") or error, then auto-hide. */
  finishSave: (ok: boolean, message?: string) => void;
}

const Ctx = createContext<AdminUiApi | null>(null);

export function useAdminUi(): AdminUiApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAdminUi must be used inside <AdminUiProvider>");
  return ctx;
}

const STYLES: Record<Kind, { box: string; icon: typeof Info; iconCls: string }> = {
  success: { box: "border-emerald-200 bg-white", icon: CheckCircle2, iconCls: "text-emerald-600" },
  error: { box: "border-red-200 bg-white", icon: XCircle, iconCls: "text-red-600" },
  info: { box: "border-border-soft bg-white", icon: Info, iconCls: "text-ink-muted" },
};

export function AdminUiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [saveState, setSaveState] = useState<{ phase: SavePhase; message: string }>({
    phase: "idle",
    message: "",
  });
  const nextId = useRef(1);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback((kind: Kind, message: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    window.setTimeout(() => dismiss(id), kind === "error" ? 6500 : 3500);
  }, [dismiss]);

  const beginSave = useCallback((label = "Saving changes…") => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSaveState({ phase: "saving", message: label });
  }, []);

  const finishSave = useCallback((ok: boolean, message?: string) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSaveState({
      phase: ok ? "saved" : "error",
      message: message || (ok ? "Saved successfully" : "Could not save changes"),
    });
    saveTimerRef.current = window.setTimeout(() => {
      setSaveState({ phase: "idle", message: "" });
      saveTimerRef.current = null;
    }, ok ? 2100 : 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const confirmDelete = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    []
  );

  const close = (result: boolean) => {
    dialog?.resolve(result);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { dialog.resolve(false); setDialog(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  return (
    <Ctx.Provider value={{ notify, confirmDelete, beginSave, finishSave }}>
      {children}

      {/* Top shimmer progress line while saving */}
      {saveState.phase === "saving" && (
        <div
          aria-hidden="true"
          className="ga-admin-save-shimmer pointer-events-none fixed inset-x-0 top-0 z-[130] h-1 bg-accent/70"
        />
      )}

      {/* Floating bottom-center saving indicator */}
      {saveState.phase !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "ga-admin-save-dock pointer-events-none fixed bottom-6 left-1/2 z-[125] flex items-center gap-2.5 overflow-hidden rounded-full border px-5 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-md",
            saveState.phase === "saving" && "border-white/15 bg-ink/95 text-white",
            saveState.phase === "saved" && "border-emerald-300 bg-emerald-600 text-white",
            saveState.phase === "error" && "border-red-300 bg-red-600 text-white"
          )}
        >
          {saveState.phase === "saving" && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />
          )}
          {saveState.phase === "saved" && (
            <CheckCircle2 className="ga-admin-check-pop h-4 w-4 shrink-0 text-white" />
          )}
          {saveState.phase === "error" && (
            <XCircle className="ga-admin-check-pop h-4 w-4 shrink-0 text-white" />
          )}
          <span className="whitespace-nowrap">{saveState.message}</span>
          {saveState.phase === "saving" && (
            <span
              aria-hidden="true"
              className="ga-admin-save-shimmer pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/15"
            />
          )}
        </div>
      )}

      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite">
        {toasts.map((t) => {
          const s = STYLES[t.kind];
          return (
            <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className={cn("pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg", s.box)}>
              <s.icon className={cn("mt-0.5 h-5 w-5 shrink-0", s.iconCls)} />
              <p className="flex-1 font-medium text-ink">{t.message}</p>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertTriangle className="h-5 w-5" /></span>
              <div>
                <h2 id="confirm-title" className="text-base font-bold text-ink">{dialog.title}</h2>
                {dialog.message && <p className="mt-1 text-sm text-ink-muted">{dialog.message}</p>}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button ref={cancelRef} type="button" onClick={() => close(false)} className="rounded-lg border border-border-soft px-4 py-2 text-sm font-semibold hover:bg-surface-alt">Cancel</button>
              <button type="button" onClick={() => close(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"><Trash2 className="h-4 w-4" />{dialog.confirmLabel || "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
