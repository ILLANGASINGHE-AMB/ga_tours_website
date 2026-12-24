"use client";

import { useState } from "react";
import { KeyRound, X } from "lucide-react";
import { useAdminUi } from "@/components/admin/AdminUi";
import { inputCls, labelCls } from "@/components/admin/shared";

export function ChangePasswordButton() {
  const { notify } = useAdminUi();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    setOpen(false);
    setCurrent("");
    setNext("");
    setAgain("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 12) return notify("error", "Use at least 12 characters for the new password.");
    if (!/[a-z]/.test(next) || !/[A-Z]/.test(next) || !/[0-9]/.test(next) || !/[^a-zA-Z0-9]/.test(next)) {
      return notify("error", "Include uppercase, lowercase, a number, and a special character.");
    }
    if (next !== again) return notify("error", "The two new passwords do not match.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return notify("error", json.error || "Could not change the password.");
      notify("success", "Password changed. Other devices have been signed out.");
      close();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white lg:py-2 lg:text-xs"
      >
        <KeyRound className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
        Change Password
      </button>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Change password">
          <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 text-ink shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">Change password</h2>
              <button type="button" onClick={close} aria-label="Close" className="p-1 text-ink-muted"><X className="h-5 w-5" /></button>
            </div>
            <div>
              <label className={labelCls}>Current password</label>
              <input type="password" autoComplete="current-password" className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls}>New password (12+ chars, A-z, 0-9 &amp; symbol)</label>
              <input type="password" autoComplete="new-password" className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} required minLength={12} />
            </div>
            <div>
              <label className={labelCls}>New password again</label>
              <input type="password" autoComplete="new-password" className={inputCls} value={again} onChange={(e) => setAgain(e.target.value)} required />
            </div>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {busy ? "Saving…" : "Save new password"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
