"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { useAdminUi } from "@/components/admin/AdminUi";
import { inputCls, labelCls } from "@/components/admin/shared";

type Stage = "idle" | "password" | "scan" | "codes" | "disable";

export function TwoFactorButton() {
  const { notify } = useAdminUi();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [recoveryLeft, setRecoveryLeft] = useState(0);
  const [stage, setStage] = useState<Stage>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/admin/2fa", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { enabled?: boolean; recoveryLeft?: number } | null) => {
        if (!j) return;
        setEnabled(Boolean(j.enabled));
        setRecoveryLeft(j.recoveryLeft ?? 0);
      })
      .catch(() => {});
  }, [open]);

  function close() {
    setOpen(false);
    setStage("idle");
    setPassword("");
    setCode("");
    setSecret("");
    setUri("");
    setRecoveryCodes([]);
  }

  async function call(body: Record<string, string>) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        notify("error", (json.error as string) || "Something went wrong.");
        return null;
      }
      return json;
    } finally {
      setBusy(false);
    }
  }

  async function begin(e: React.FormEvent) {
    e.preventDefault();
    const json = await call({ action: "begin", password });
    if (!json) return;
    setSecret(json.secret as string);
    setUri(json.uri as string);
    setPassword("");
    setStage("scan");
  }

  async function enable(e: React.FormEvent) {
    e.preventDefault();
    const json = await call({ action: "enable", code });
    if (!json) return;
    setRecoveryCodes(json.recoveryCodes as string[]);
    setEnabled(true);
    setCode("");
    setStage("codes");
    notify("success", "Two-factor sign-in is now on.");
  }

  async function disable(e: React.FormEvent) {
    e.preventDefault();
    const json = await call({ action: "disable", password, code });
    if (!json) return;
    setEnabled(false);
    notify("success", "Two-factor sign-in is now off.");
    close();
  }

  const groupedSecret = secret.replace(/(.{4})/g, "$1 ").trim();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white lg:py-2 lg:text-xs"
      >
        <ShieldCheck className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
        Two-Factor Sign-In
      </button>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Two-factor sign-in">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 text-ink shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">Two-factor sign-in</h2>
              <button type="button" onClick={close} aria-label="Close" className="p-1 text-ink-muted"><X className="h-5 w-5" /></button>
            </div>

            {enabled === null && <p className="text-sm text-ink-muted">Loading…</p>}

            {enabled === false && stage === "idle" && (
              <>
                <p className="text-sm text-ink-muted">
                  Add a second step to signing in: a 6-digit code from an authenticator app (Google Authenticator,
                  Microsoft Authenticator, Authy, 1Password). A stolen password alone will no longer be enough.
                </p>
                <button type="button" onClick={() => setStage("password")} className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white">
                  Turn on
                </button>
              </>
            )}

            {enabled === false && stage === "password" && (
              <form onSubmit={begin} className="space-y-3">
                <div>
                  <label className={labelCls}>Confirm your password</label>
                  <input type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <button type="submit" disabled={busy} className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {busy ? "Checking…" : "Continue"}
                </button>
              </form>
            )}

            {stage === "scan" && (
              <form onSubmit={enable} className="space-y-3">
                <p className="text-sm text-ink-muted">
                  In your authenticator app choose <b>Add account → Enter a setup key</b>, then enter this key
                  (account: your admin email, type: time-based):
                </p>
                <p className="select-all break-all rounded-xl bg-surface px-3 py-2.5 text-center font-mono text-sm font-semibold tracking-wider">
                  {groupedSecret}
                </p>
                <a href={uri} className="block text-center text-xs font-semibold underline">
                  Open in authenticator app (phone only)
                </a>
                <div>
                  <label className={labelCls}>Enter the 6-digit code it shows</label>
                  <input inputMode="numeric" autoComplete="one-time-code" maxLength={7} className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} required />
                </div>
                <button type="submit" disabled={busy} className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {busy ? "Verifying…" : "Verify and turn on"}
                </button>
              </form>
            )}

            {stage === "codes" && (
              <>
                <p className="text-sm font-semibold text-amber-800">
                  Save these recovery codes now. Each works once if you lose your phone. They will not be shown again.
                </p>
                <ul className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-3 font-mono text-sm">
                  {recoveryCodes.map((c) => (
                    <li key={c} className="select-all">{c}</li>
                  ))}
                </ul>
                <button type="button" onClick={close} className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white">
                  I have saved them
                </button>
              </>
            )}

            {enabled === true && stage === "idle" && (
              <>
                <p className="text-sm text-emerald-700 font-semibold">Two-factor sign-in is ON.</p>
                <p className="text-xs text-ink-muted">Unused recovery codes left: {recoveryLeft}</p>
                <button type="button" onClick={() => setStage("disable")} className="w-full rounded-xl border border-red-300 px-4 py-2.5 text-sm font-bold text-red-700">
                  Turn off
                </button>
              </>
            )}

            {stage === "disable" && (
              <form onSubmit={disable} className="space-y-3">
                <div>
                  <label className={labelCls}>Current password</label>
                  <input type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <div>
                  <label className={labelCls}>Authenticator or recovery code</label>
                  <input autoComplete="one-time-code" className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} required />
                </div>
                <button type="submit" disabled={busy} className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {busy ? "Turning off…" : "Turn off two-factor"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
