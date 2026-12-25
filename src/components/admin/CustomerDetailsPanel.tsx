"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  Car,
  Clock,
  Download,
  ExternalLink,
  IdCard,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { useAdminUi } from "@/components/admin/AdminUi";
import type { CustomerRecord, RentalDocSettings } from "@/types/cms";
import { cn, formatDateTime, formatServiceName } from "@/lib/utils";

function formatExpiryLabel(hours: number): string {
  if (hours % 24 === 0) {
    const days = hours / 24;
    return days === 1 ? "1 day" : `${days} days`;
  }
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

function getExpiryState(expiresAtIso: string): {
  expired: boolean;
  soon: boolean;
  label: string;
} {
  const expMs = new Date(expiresAtIso).getTime();
  if (Number.isNaN(expMs)) {
    return { expired: false, soon: false, label: "No expiry set" };
  }
  const diffMs = expMs - Date.now();
  if (diffMs <= 0) {
    return { expired: true, soon: false, label: "Expired" };
  }
  const hoursLeft = Math.ceil(diffMs / 3_600_000);
  if (hoursLeft <= 24) {
    return {
      expired: false,
      soon: true,
      label: `Expires in ${hoursLeft} ${hoursLeft === 1 ? "hour" : "hours"}`,
    };
  }
  const daysLeft = Math.ceil(diffMs / 86_400_000);
  return {
    expired: false,
    soon: false,
    label: `Expires in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`,
  };
}

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CustomerDetailsPanel({
  onCountChange,
}: {
  onCountChange?: (count: number) => void;
}) {
  const { notify, confirmDelete } = useAdminUi();
  const onCountChangeRef = useRef(onCountChange);
  onCountChangeRef.current = onCountChange;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [records, setRecords] = useState<CustomerRecord[]>([]);
  const [settings, setSettings] = useState<RentalDocSettings>({
    nicExpiryHours: 168,
    autoDeleteExpired: false,
  });

  // Expiry settings form state
  const [expiryUnit, setExpiryUnit] = useState<"days" | "hours">("days");
  const [expiryValue, setExpiryValue] = useState<number>(7);
  const [autoDelete, setAutoDelete] = useState(false);
  const [applyToExisting, setApplyToExisting] = useState(false);

  // Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "expired">("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");

  // Per-record custom expiry editor
  const [editingExpiryId, setEditingExpiryId] = useState<string | null>(null);
  const [editingExpiryVal, setEditingExpiryVal] = useState("");

  // Lightbox preview
  const [lightbox, setLightbox] = useState<{
    title: string;
    src: string;
    downloadHref: string;
  } | null>(null);

  const syncFormFromSettings = useCallback((s: RentalDocSettings) => {
    setSettings(s);
    setAutoDelete(Boolean(s.autoDeleteExpired));
    if (s.nicExpiryHours % 24 === 0) {
      setExpiryUnit("days");
      setExpiryValue(Math.max(1, s.nicExpiryHours / 24));
    } else {
      setExpiryUnit("hours");
      setExpiryValue(Math.max(1, s.nicExpiryHours));
    }
  }, []);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/customers", { cache: "no-store" });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "Could not load customer details.");
      }
      const json = (await res.json()) as {
        records: CustomerRecord[];
        settings: RentalDocSettings;
      };
      setRecords(json.records);
      onCountChangeRef.current?.(json.records.length);
      syncFormFromSettings(json.settings);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load customer details.");
    } finally {
      setLoading(false);
    }
  }, [notify, syncFormFromSettings]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const computedHours = useMemo(() => {
    const raw = expiryUnit === "days" ? expiryValue * 24 : expiryValue;
    return Math.min(8760, Math.max(1, Math.round(raw || 1)));
  }, [expiryUnit, expiryValue]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "settings",
          nicExpiryHours: computedHours,
          autoDeleteExpired: autoDelete,
          applyToExisting,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        records?: CustomerRecord[];
        settings?: RentalDocSettings;
        updatedExisting?: number;
        purged?: { removedRecords: number; removedFiles: number };
        error?: string;
      };
      if (!res.ok || !json.settings) {
        throw new Error(json.error || "Could not save expiration settings.");
      }
      if (json.records) {
        setRecords(json.records);
        onCountChange?.(json.records.length);
      }
      syncFormFromSettings(json.settings);
      setApplyToExisting(false);

      const extras: string[] = [];
      if (json.updatedExisting) extras.push(`updated ${json.updatedExisting} existing record(s)`);
      if (json.purged?.removedRecords) {
        extras.push(`purged ${json.purged.removedRecords} expired record(s)`);
      }
      notify(
        "success",
        `NIC expiration set to ${formatExpiryLabel(json.settings.nicExpiryHours)}${
          extras.length ? ` (${extras.join(", ")})` : ""
        }.`
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateRecordExpiry(
    id: string,
    payload: { extendHours?: number; expiresAt?: string }
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateExpiry", id, ...payload }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        records?: CustomerRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Could not update expiration.");
      if (json.records) {
        setRecords(json.records);
        onCountChange?.(json.records.length);
      }
      setEditingExpiryId(null);
      notify("success", "Customer NIC expiration updated.");
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Could not update expiration.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRecord(rec: CustomerRecord) {
    const ok = await confirmDelete({
      title: `Delete ${rec.customerName}?`,
      message:
        "This permanently removes the customer record and deletes both NIC Front and NIC Back photos from private storage.",
      confirmLabel: "Delete Permanently",
    });
    if (!ok) return;

    setBusy(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rec.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        records?: CustomerRecord[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Could not delete record.");
      if (json.records) {
        setRecords(json.records);
        onCountChange?.(json.records.length);
      }
      notify("success", `Deleted record and NIC photos for ${rec.customerName}.`);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to delete record.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePurgeExpired() {
    const ok = await confirmDelete({
      title: `Purge ${expiredCount} expired record(s)?`,
      message:
        "This permanently deletes all expired customer records and removes their NIC photos from private storage.",
      confirmLabel: "Purge Expired",
    });
    if (!ok) return;

    setBusy(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purgeExpired: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        records?: CustomerRecord[];
        purged?: { removedRecords: number; removedFiles: number };
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Could not purge expired records.");
      if (json.records) {
        setRecords(json.records);
        onCountChange?.(json.records.length);
      }
      notify(
        "success",
        `Purged ${json.purged?.removedRecords ?? 0} expired record(s) and ${
          json.purged?.removedFiles ?? 0
        } NIC photo(s).`
      );
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to purge expired records.");
    } finally {
      setBusy(false);
    }
  }

  const servicesPresent = useMemo(() => {
    const set = new Set(records.map((r) => r.service).filter(Boolean));
    return [...set];
  }, [records]);

  const expiredCount = useMemo(
    () => records.filter((r) => getExpiryState(r.nicExpiresAt).expired).length,
    [records]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      const state = getExpiryState(r.nicExpiresAt);
      if (statusFilter === "active" && state.expired) return false;
      if (statusFilter === "expired" && !state.expired) return false;
      if (serviceFilter !== "all" && r.service !== serviceFilter) return false;
      if (!q) return true;
      return [
        r.customerName,
        r.nicNumber,
        r.phone,
        r.email,
        r.vehicleName,
        r.reference,
        formatServiceName(r.service),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [records, query, statusFilter, serviceFilter]);

  const presets: { label: string; value: number; unit: "hours" | "days" }[] = [
    { label: "12 hours", value: 12, unit: "hours" },
    { label: "1 day", value: 1, unit: "days" },
    { label: "3 days", value: 3, unit: "days" },
    { label: "7 days", value: 7, unit: "days" },
    { label: "14 days", value: 14, unit: "days" },
    { label: "30 days", value: 30, unit: "days" },
    { label: "90 days", value: 90, unit: "days" },
  ];

  return (
    <div className="space-y-6">
      {/* Sticky Header */}
      <div className="sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
        <div className="min-w-0">
          <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">
            Customer Details
          </h1>
          <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
            Customer NIC verification photos, selected service &amp; vehicle, and configurable NIC
            expiration.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {expiredCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handlePurgeExpired}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Purge Expired ({expiredCount})
            </button>
          )}
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadCustomers()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-ink disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Refresh
          </button>
        </div>
      </div>

      {/* NIC Expiration Settings Card */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-ink">
              <CalendarClock className="h-5 w-5 text-forest" />
              NIC Expiration Control
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Controls how long shared WhatsApp NIC photo links stay valid and when records expire.
              Current setting:{" "}
              <strong className="text-ink">
                {formatExpiryLabel(settings.nicExpiryHours)}
              </strong>
              .
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin can always download stored NICs
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {presets.map((p) => {
            const isSelected = expiryUnit === p.unit && expiryValue === p.value;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setExpiryUnit(p.unit);
                  setExpiryValue(p.value);
                }}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  isSelected
                    ? "border-ink bg-ink text-white"
                    : "border-border-soft bg-surface text-ink-muted hover:border-ink hover:text-ink"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-[auto_1fr_auto] md:items-end">
          <div className="flex items-end gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Duration
              </label>
              <input
                type="number"
                min={1}
                max={expiryUnit === "days" ? 365 : 8760}
                value={expiryValue}
                onChange={(e) => setExpiryValue(Math.max(1, Number(e.target.value) || 1))}
                className="w-24 rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Unit
              </label>
              <select
                value={expiryUnit}
                onChange={(e) => {
                  const next = e.target.value === "hours" ? "hours" : "days";
                  setExpiryUnit(next);
                  if (next === "days" && expiryValue > 365) setExpiryValue(365);
                }}
                className="rounded-xl border border-border-soft bg-surface px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-forest focus:bg-white"
              >
                <option value="days">Days</option>
                <option value="hours">Hours</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 text-xs text-ink-muted">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={applyToExisting}
                onChange={(e) => setApplyToExisting(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                Also recalculate expiration for all existing customer records (from their upload
                time)
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={autoDelete}
                onChange={(e) => setAutoDelete(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                Auto-delete expired NIC files from storage (leave unchecked to keep files
                downloadable by Admin after WhatsApp link expiry)
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-ink px-5 py-2 text-xs font-semibold text-white transition hover:bg-forest disabled:opacity-50"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Expiration ({formatExpiryLabel(computedHours)})
          </button>
        </div>
      </form>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, NIC, phone, vehicle, or ref..."
            className="w-full rounded-full border border-border-soft bg-white py-2 pl-10 pr-4 text-xs text-ink outline-none focus:border-forest"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "active", "expired"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition",
                statusFilter === st
                  ? "bg-ink text-white"
                  : "border border-border-soft bg-white text-ink-muted hover:text-ink"
              )}
            >
              {st === "all"
                ? `All (${records.length})`
                : st === "active"
                  ? `Active (${records.length - expiredCount})`
                  : `Expired (${expiredCount})`}
            </button>
          ))}

          {servicesPresent.length > 1 && (
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="rounded-full border border-border-soft bg-white px-3.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-forest"
            >
              <option value="all">All Services</option>
              {servicesPresent.map((s) => (
                <option key={s} value={s}>
                  {formatServiceName(s)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Customer Records List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border-soft bg-white p-12 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading customer details...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-border-soft bg-white p-10 text-center">
          <IdCard className="mx-auto h-8 w-8 text-ink-muted/60" />
          <p className="mt-3 text-sm font-semibold text-ink">
            {records.length === 0 ? "No customer NIC submissions yet" : "No matching records"}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {records.length === 0
              ? "When customers submit the Rent a Car form with their NIC photos, their details and downloadable NIC images appear here automatically."
              : "Try clearing your search or status filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => {
            const expState = getExpiryState(rec.nicExpiresAt);
            const frontViewUrl = `/api/admin/customers/${encodeURIComponent(rec.id)}/nic?side=front`;
            const backViewUrl = `/api/admin/customers/${encodeURIComponent(rec.id)}/nic?side=back`;
            const frontDownloadUrl = `${frontViewUrl}&download=1`;
            const backDownloadUrl = `${backViewUrl}&download=1`;

            return (
              <article
                key={rec.id}
                className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm"
              >
                {/* Header row: Name, Service, Vehicle, Expiry Status */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-soft pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-lg font-semibold text-ink">
                        {rec.customerName}
                      </h3>
                      {rec.reference && (
                        <span className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                          {rec.reference}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent/25 px-2.5 py-1 font-semibold text-ink">
                        Service: {formatServiceName(rec.service)}
                      </span>
                      {rec.vehicleName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2.5 py-1 font-semibold text-forest">
                          <Car className="h-3.5 w-3.5" />
                          {rec.vehicleName}
                        </span>
                      )}
                      {rec.customerType && (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 font-semibold capitalize",
                            rec.customerType === "foreign"
                              ? "bg-sky-50 text-sky-800 border border-sky-200"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          )}
                        >
                          {rec.customerType === "foreign" ? "Foreign" : "Local"}
                        </span>
                      )}
                      {rec.estimatedTotal && (
                        <span className="rounded-full border border-border-soft px-2.5 py-1 font-semibold text-ink">
                          {rec.estimatedTotal}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 text-right">
                    <span
                      title={`Expires: ${formatDateTime(rec.nicExpiresAt)}`}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
                        expState.expired
                          ? "bg-red-50 text-red-700"
                          : expState.soon
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                      )}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {expState.label}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      Submitted {formatDateTime(rec.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Body: Customer Info + NIC Front & Back Photos */}
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
                  {/* Left: Customer metadata */}
                  <div className="space-y-2.5 text-xs text-ink">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {rec.nicNumber && (
                        <div className="rounded-xl bg-surface p-2.5">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                            NIC Number
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 font-semibold">
                            <IdCard className="h-3.5 w-3.5 text-forest" />
                            {rec.nicNumber}
                          </span>
                        </div>
                      )}
                      {rec.phone && (
                        <div className="rounded-xl bg-surface p-2.5">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                            Phone / WhatsApp
                          </span>
                          <a
                            href={`tel:${rec.phone}`}
                            className="mt-0.5 flex items-center gap-1.5 font-semibold hover:underline"
                          >
                            <Phone className="h-3.5 w-3.5 text-forest" />
                            {rec.phone}
                          </a>
                        </div>
                      )}
                    </div>

                    {rec.address && (
                      <div className="rounded-xl bg-surface p-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                          Address
                        </span>
                        <span className="mt-0.5 flex items-start gap-1.5 font-medium">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
                          {rec.address}
                        </span>
                      </div>
                    )}

                    {rec.email && (
                      <div className="rounded-xl bg-surface p-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                          Email
                        </span>
                        <a
                          href={`mailto:${rec.email}`}
                          className="mt-0.5 flex items-center gap-1.5 font-medium hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5 text-forest" />
                          {rec.email}
                        </a>
                      </div>
                    )}

                    {(rec.pickupDate || rec.returnDate || rec.pickupLocation) && (
                      <div className="rounded-xl border border-border-soft p-2.5 space-y-1">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                          Booking &amp; Pickup
                        </span>
                        {(rec.pickupDate || rec.returnDate) && (
                          <p>
                            <strong>Dates:</strong> {rec.pickupDate || "—"}
                            {rec.returnDate ? ` → ${rec.returnDate}` : ""}
                            {rec.pickupTime ? ` (${rec.pickupTime})` : ""}
                          </p>
                        )}
                        {rec.pickupLocation && (
                          <p>
                            <strong>Pickup Location:</strong> {rec.pickupLocation}
                          </p>
                        )}
                      </div>
                    )}

                    {rec.specialNotes && (
                      <div className="rounded-xl border border-border-soft bg-amber-50/40 p-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                          Special Notes
                        </span>
                        <p className="mt-0.5 whitespace-pre-wrap text-ink">{rec.specialNotes}</p>
                      </div>
                    )}
                  </div>

                  {/* Right: NIC Front & Back Photos with Always-On Admin Download */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      {
                        label: "NIC Front",
                        path: rec.nicFrontPath,
                        viewUrl: frontViewUrl,
                        downloadUrl: frontDownloadUrl,
                      },
                      {
                        label: "NIC Back",
                        path: rec.nicBackPath,
                        viewUrl: backViewUrl,
                        downloadUrl: backDownloadUrl,
                      },
                    ].map((doc) => (
                      <div
                        key={doc.label}
                        className="flex flex-col overflow-hidden rounded-xl border border-border-soft bg-surface"
                      >
                        <div className="flex items-center justify-between border-b border-border-soft bg-white px-3 py-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-ink">
                            {doc.label}
                          </span>
                          {doc.path && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  title: `${rec.customerName} — ${doc.label}`,
                                  src: doc.viewUrl,
                                  downloadHref: doc.downloadUrl,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
                            >
                              <ZoomIn className="h-3.5 w-3.5" />
                              Zoom
                            </button>
                          )}
                        </div>

                        {doc.path ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                title: `${rec.customerName} — ${doc.label}`,
                                src: doc.viewUrl,
                                downloadHref: doc.downloadUrl,
                              })
                            }
                            className="group relative flex h-44 w-full items-center justify-center overflow-hidden bg-neutral-100"
                          >
                            <img
                              src={doc.viewUrl}
                              alt={`${rec.customerName} ${doc.label}`}
                              loading="lazy"
                              className="h-full w-full object-contain transition duration-200 group-hover:scale-[1.03]"
                            />
                          </button>
                        ) : (
                          <div className="flex h-44 items-center justify-center text-xs text-ink-muted">
                            No photo stored
                          </div>
                        )}

                        {doc.path && (
                          <div className="flex items-center gap-2 border-t border-border-soft bg-white p-2.5">
                            <a
                              href={doc.downloadUrl}
                              download
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-xs font-semibold text-white transition hover:bg-forest"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download {doc.label}
                            </a>
                            <a
                              href={doc.viewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open full image in new tab"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-soft text-ink-muted hover:border-ink hover:text-ink"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Controls: Adjust Expiry & Delete */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-soft pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-ink-muted">
                      Expiry: <strong className="text-ink">{formatDateTime(rec.nicExpiresAt)}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleUpdateRecordExpiry(rec.id, {
                          extendHours: settings.nicExpiryHours,
                        })
                      }
                      className="rounded-full border border-border-soft bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-ink disabled:opacity-50"
                    >
                      Reset to +{formatExpiryLabel(settings.nicExpiryHours)}
                    </button>

                    {editingExpiryId === rec.id ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="datetime-local"
                          value={editingExpiryVal}
                          onChange={(e) => setEditingExpiryVal(e.target.value)}
                          className="rounded-lg border border-border-soft bg-white px-2 py-1 text-[11px] text-ink"
                        />
                        <button
                          type="button"
                          disabled={busy || !editingExpiryVal}
                          onClick={() =>
                            void handleUpdateRecordExpiry(rec.id, {
                              expiresAt: new Date(editingExpiryVal).toISOString(),
                            })
                          }
                          className="rounded-full bg-forest px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingExpiryId(null)}
                          className="rounded-full border border-border-soft px-2 py-1 text-[11px] font-semibold text-ink-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpiryId(rec.id);
                          setEditingExpiryVal(toDatetimeLocal(rec.nicExpiresAt));
                        }}
                        className="rounded-full border border-border-soft bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:border-ink hover:text-ink"
                      >
                        Adjust Expiry Date
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteRecord(rec)}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Record
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen NIC Photo Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-border-soft px-4 py-3">
              <p className="truncate text-sm font-semibold text-ink">{lightbox.title}</p>
              <div className="flex items-center gap-2">
                <a
                  href={lightbox.downloadHref}
                  download
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  aria-label="Close preview"
                  onClick={() => setLightbox(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border-soft text-ink hover:bg-surface"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-950 p-4">
              <img
                src={lightbox.src}
                alt={lightbox.title}
                className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
