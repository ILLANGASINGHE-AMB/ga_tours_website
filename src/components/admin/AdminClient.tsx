"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  CalendarCheck,
  Car,
  FileEdit,
  Image as ImageIcon,
  MessageSquareHeart,
  Settings,
  Inbox,
  LogOut,
  ExternalLink,
  Search,
  Download,
  MessageCircle,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  CheckCircle2,
  Trash2,
  Plus,
  Archive,
  ShieldCheck,
  Star,
  FileText,
  X,
} from "lucide-react";
import type {
  Booking,
  BookingStatus,
  Database,
  GalleryCategory,
  GalleryItem,
  ServiceSlug,
  Vehicle,
} from "@/types/cms";
import {
  buildWhatsAppUrl,
  cn,
  formatDateShort,
  formatDateTime,
  formatServiceName,
  generateId,
} from "@/lib/utils";

type AdminData = Omit<Database, "users">;
type Tab =
  | "dashboard"
  | "bookings"
  | "fleet"
  | "cms"
  | "gallery"
  | "feedback"
  | "seo"
  | "messages";

const BOOKING_STATUSES: BookingStatus[] = [
  "New",
  "Contacted",
  "Quotation Sent",
  "Confirmed",
  "Completed",
  "Cancelled",
];

const STATUS_BADGE: Record<BookingStatus, string> = {
  New: "bg-blue-50 text-blue-700 border-blue-200",
  Contacted: "bg-amber-50 text-amber-800 border-amber-200",
  "Quotation Sent": "bg-purple-50 text-purple-700 border-purple-200",
  Confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Completed: "bg-slate-100 text-slate-700 border-slate-200",
  Cancelled: "bg-red-50 text-red-700 border-red-200",
};

export function AdminClient() {
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [toast, setToast] = useState<string | null>(null);

  // Login state
  const [email, setEmail] = useState("admin@gatours.lk");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Bookings filter state
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState<"All" | BookingStatus>("All");
  const [bookingServiceFilter, setBookingServiceFilter] = useState<"All" | ServiceSlug>("All");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  // Gallery new item
  const [newGalTitle, setNewGalTitle] = useState("");
  const [newGalCaption, setNewGalCaption] = useState("");
  const [newGalCat, setNewGalCat] = useState<GalleryCategory>("Vehicles");
  const [newGalImage, setNewGalImage] = useState("/images/toyota-hiace.jpg");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function loadAdmin() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/data", { cache: "no-store" });
      if (res.status === 401) {
        setAuthed(false);
        setData(null);
        return;
      }
      const json = (await res.json()) as {
        session: { name: string };
        data: AdminData;
      };
      setAuthed(true);
      setAdminName(json.session.name);
      setData(json.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Sign in failed.");
      await loadAdmin();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Invalid login.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthed(false);
    setData(null);
    setPassword("");
  }

  async function saveSection<K extends keyof Omit<AdminData, "activityLogs">>(
    section: K,
    value: AdminData[K],
    summary?: string
  ) {
    const res = await fetch("/api/admin/data", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section, value, summary }),
    });
    if (!res.ok) {
      showToast("Failed to save changes.");
      return;
    }
    const json = (await res.json()) as { data: AdminData };
    setData(json.data);
    if (selectedBooking && section === "bookings") {
      const updated = json.data.bookings.find((b) => b.id === selectedBooking.id);
      if (updated) setSelectedBooking(updated);
    }
    showToast(summary || "Changes saved and published live.");
  }

  const filteredBookings = useMemo(() => {
    if (!data) return [];
    const q = bookingSearch.trim().toLowerCase();
    return data.bookings.filter((b) => {
      if (bookingStatusFilter !== "All" && b.status !== bookingStatusFilter) return false;
      if (bookingServiceFilter !== "All" && b.service !== bookingServiceFilter) return false;
      if (!q) return true;
      return (
        b.reference.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.vehicleName.toLowerCase().includes(q)
      );
    });
  }, [data, bookingSearch, bookingStatusFilter, bookingServiceFilter]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <p className="text-sm font-medium text-ink-muted">Loading Admin CMS...</p>
      </div>
    );
  }

  if (!authed || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
          <div className="mb-6">
            <img
              src="/images/ga-tours-logo.png"
              alt="GA Tours logo"
              className="h-12 w-auto object-contain"
            />
            <div className="mt-3">
              <h1 className="font-serif text-2xl font-semibold text-ink">
                Admin CMS Panel
              </h1>
              <p className="text-xs text-ink-muted">GA Tours Management Portal</p>
            </div>
          </div>

          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
              Protected Admin Area
            </p>
            <p className="mt-1 text-amber-900/80">
              Demo credentials: <strong>admin@gatours.lk</strong> / <strong>GATours@2026</strong>
            </p>
          </div>

          {loginError && (
            <p className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {loginError}
            </p>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Admin Email
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Password
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-full bg-ink py-3 text-sm font-semibold text-white transition hover:bg-forest disabled:opacity-60"
            >
              {loginBusy ? "Signing in..." : "Sign In to Admin Panel"}
            </button>
          </form>

          <Link
            href="/"
            className="mt-6 block text-center text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Return to Public Website
          </Link>
        </div>
      </div>
    );
  }

  const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    {
      id: "bookings",
      label: "Bookings",
      icon: CalendarCheck,
      count: data.bookings.filter((b) => b.status === "New").length || undefined,
    },
    { id: "fleet", label: "Fleet", icon: Car },
    { id: "cms", label: "Homepage & CMS", icon: FileEdit },
    { id: "gallery", label: "Gallery", icon: ImageIcon },
    {
      id: "feedback",
      label: "Feedback",
      icon: MessageSquareHeart,
      count: data.testimonials.filter((t) => t.status === "Pending").length || undefined,
    },
    { id: "seo", label: "SEO & Settings", icon: Settings },
    {
      id: "messages",
      label: "Messages",
      icon: Inbox,
      count: data.contactMessages.filter((m) => m.status === "Unread").length || undefined,
    },
  ];

  // Dashboard Metrics computed dynamically from DB
  const stats = [
    { label: "Total Inquiries", value: data.bookings.length },
    { label: "New", value: data.bookings.filter((b) => b.status === "New").length },
    { label: "Contacted", value: data.bookings.filter((b) => b.status === "Contacted").length },
    { label: "Quotations Sent", value: data.bookings.filter((b) => b.status === "Quotation Sent").length },
    { label: "Confirmed", value: data.bookings.filter((b) => b.status === "Confirmed").length },
    { label: "Completed", value: data.bookings.filter((b) => b.status === "Completed").length },
    { label: "Active Vehicles", value: data.vehicles.filter((v) => v.active && !v.archived).length },
    { label: "Published Reviews", value: data.testimonials.filter((t) => t.published && t.status === "Approved").length },
  ];

  const moveHomepageSection = (idx: number, dir: -1 | 1) => {
    const sorted = [...data.homepageSections].sort((a, b) => a.order - b.order);
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    [sorted[idx], sorted[target]] = [sorted[target], sorted[idx]];
    const updated = sorted.map((s, i) => ({ ...s, order: i + 1 }));
    saveSection("homepageSections", updated, "Reordered homepage sections.");
  };

  const toggleVehicleFlag = (id: string, key: "featured" | "active" | "archived") => {
    const updated = data.vehicles.map((v) => (v.id === id ? { ...v, [key]: !v[key] } : v));
    saveSection("vehicles", updated, `Updated vehicle ${key} status.`);
  };

  const updateVehicleField = <K extends keyof Vehicle>(id: string, key: K, value: Vehicle[K]) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, [key]: value } : v)),
          }
        : prev
    );
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-ink text-white shrink-0 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div className="flex flex-col gap-1.5">
              <div className="inline-block rounded-xl bg-white px-2.5 py-1.5">
                <img
                  src="/images/ga-tours-logo.png"
                  alt="GA Tours logo"
                  className="h-8 w-auto object-contain"
                />
              </div>
              <p className="text-[10px] uppercase tracking-wider text-white/55">
                CMS Admin / {adminName}
              </p>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition whitespace-nowrap",
                  tab === item.id
                    ? "bg-accent text-ink"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.count ? (
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", tab === item.id ? "bg-ink text-white" : "bg-accent text-ink")}>
                    {item.count}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 p-4 border-t border-white/10">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-red-300 hover:bg-white/5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {toast && (
          <div className="fixed right-5 top-5 z-50 flex items-center gap-2 rounded-full bg-forest px-5 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-accent" />
            {toast}
          </div>
        )}

        {/* DASHBOARD */}
        {tab === "dashboard" && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-ink">
                  Dashboard Overview
                </h1>
                <p className="mt-1 text-sm text-ink-muted">
                  Real-time metrics calculated from stored records.
                </p>
              </div>
              <Link
                href="/"
                target="_blank"
                className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-ink hover:border-ink"
              >
                Open Website
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-border-soft bg-white p-5 shadow-sm"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {s.label}
                  </p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-border-soft bg-white p-6">
                <h2 className="font-serif text-xl font-semibold text-ink mb-4">
                  Recent Inquiries
                </h2>
                <div className="space-y-3">
                  {data.bookings.slice(0, 5).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBooking(b);
                        setTab("bookings");
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-border-soft bg-surface p-3.5 text-left transition hover:border-forest"
                    >
                      <div>
                        <p className="text-sm font-bold text-ink">
                          {b.customerName} <span className="text-xs font-normal text-ink-muted">/ {b.reference}</span>
                        </p>
                        <p className="text-xs text-ink-muted">{b.vehicleName} ({formatServiceName(b.service)})</p>
                      </div>
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", STATUS_BADGE[b.status])}>
                        {b.status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border-soft bg-white p-6">
                <h2 className="font-serif text-xl font-semibold text-ink mb-4">
                  Recent Activity Log
                </h2>
                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {data.activityLogs.slice(0, 10).map((log) => (
                    <div key={log.id} className="border-b border-border-soft pb-3 last:border-0">
                      <p className="text-xs font-bold text-ink">
                        {log.action} <span className="font-normal text-ink-muted">/ {log.entity}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{log.detail}</p>
                      <p className="mt-1 text-[10px] text-ink-muted/70">
                        {log.actor} / {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BOOKINGS */}
        {tab === "bookings" && (
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-ink">
                Booking Management
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Review inquiries, download summary PDFs, access private documents, and update booking statuses.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search reference, customer name, phone..."
                  className="w-full rounded-full border border-border-soft bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-forest"
                />
              </div>
              <select
                value={bookingServiceFilter}
                onChange={(e) => setBookingServiceFilter(e.target.value as "All" | ServiceSlug)}
                className="rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold outline-none"
              >
                <option value="All">All Services</option>
                <option value="rent-a-car">Rent a Car</option>
                <option value="tourism">Tourism</option>
                <option value="wedding-and-events">Wedding & Events</option>
              </select>
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value as "All" | BookingStatus)}
                className="rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold outline-none"
              >
                <option value="All">All Statuses</option>
                {BOOKING_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-border-soft bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-soft bg-surface text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3.5">Ref</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Service / Vehicle</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Docs</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-ink">{b.reference}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{b.customerName}</p>
                        <p className="text-xs text-ink-muted">{b.customerPhone}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink">{b.vehicleName}</p>
                        <p className="text-xs text-ink-muted">{formatServiceName(b.service)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-muted">
                        {b.pickupDate || formatDateShort(b.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {b.documents.length > 0 ? (
                          <span className="rounded-full bg-forest/10 px-2.5 py-0.5 font-semibold text-forest">
                            {b.documents.length} file(s)
                          </span>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={b.status}
                          onChange={(e) => {
                            const status = e.target.value as BookingStatus;
                            const updated = data.bookings.map((item) =>
                              item.id === b.id ? { ...item, status, updatedAt: new Date().toISOString() } : item
                            );
                            saveSection("bookings", updated, `Updated ${b.reference} status to ${status}.`);
                          }}
                          className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold outline-none", STATUS_BADGE[b.status])}
                        >
                          {BOOKING_STATUSES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(b)}
                          className="mr-2 rounded-full border border-border-soft px-3 py-1 text-xs font-semibold text-ink hover:border-ink"
                        >
                          View
                        </button>
                        <a
                          href={`/api/bookings/${b.id}/pdf`}
                          className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white hover:bg-forest"
                        >
                          <Download className="h-3 w-3" />
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Booking Detail Drawer / Modal */}
            {selectedBooking && (
              <div className="fixed inset-0 z-50 flex items-center justify-end bg-ink/50 backdrop-blur-xs">
                <div className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl">
                  <div className="flex items-start justify-between border-b border-border-soft pb-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-accent-dark">
                        {formatServiceName(selectedBooking.service)}
                      </p>
                      <h2 className="font-serif text-2xl font-semibold text-ink">
                        {selectedBooking.reference}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(null)}
                      className="rounded-full p-2 hover:bg-surface-alt"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
                    <div><dt className="text-ink-muted">Customer</dt><dd className="font-semibold text-ink">{selectedBooking.customerName}</dd></div>
                    <div><dt className="text-ink-muted">Phone</dt><dd className="font-semibold text-ink">{selectedBooking.customerPhone}</dd></div>
                    <div><dt className="text-ink-muted">Email</dt><dd className="font-semibold text-ink">{selectedBooking.customerEmail || "—"}</dd></div>
                    <div><dt className="text-ink-muted">Vehicle</dt><dd className="font-semibold text-ink">{selectedBooking.vehicleName}</dd></div>
                    {selectedBooking.pickupDate && <div><dt className="text-ink-muted">Pickup / Event Date</dt><dd className="font-semibold text-ink">{selectedBooking.pickupDate} {selectedBooking.pickupTime || ""}</dd></div>}
                    {selectedBooking.returnDate && <div><dt className="text-ink-muted">Return Date</dt><dd className="font-semibold text-ink">{selectedBooking.returnDate} {selectedBooking.returnTime || ""}</dd></div>}
                    {selectedBooking.pickupLocation && <div><dt className="text-ink-muted">Pickup Location</dt><dd className="font-semibold text-ink">{selectedBooking.pickupLocation}</dd></div>}
                    {selectedBooking.destination && <div><dt className="text-ink-muted">Destination</dt><dd className="font-semibold text-ink">{selectedBooking.destination}</dd></div>}
                    {selectedBooking.eventLocation && <div><dt className="text-ink-muted">Event Venue</dt><dd className="font-semibold text-ink">{selectedBooking.eventLocation}</dd></div>}
                    {selectedBooking.duration && <div><dt className="text-ink-muted">Duration</dt><dd className="font-semibold text-ink">{selectedBooking.duration}</dd></div>}
                  </dl>

                  {selectedBooking.notes && (
                    <div className="mt-4 rounded-xl bg-surface p-3.5 text-xs text-ink">
                      <p className="font-bold text-ink-muted uppercase mb-1">Customer Notes</p>
                      {selectedBooking.notes}
                    </div>
                  )}

                  {/* Private Identity Documents */}
                  <div className="mt-5 rounded-xl border border-forest/20 bg-forest/5 p-4">
                    <p className="text-xs font-bold text-forest flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      Private Uploaded Documents ({selectedBooking.documents.length})
                    </p>
                    {selectedBooking.documents.length === 0 ? (
                      <p className="mt-1.5 text-xs text-ink-muted">No documents attached with this inquiry.</p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {selectedBooking.documents.map((doc) => (
                          <a
                            key={doc.id}
                            href={`/api/documents/${doc.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs font-medium text-ink border border-border-soft hover:border-forest"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <FileText className="h-4 w-4 text-forest shrink-0" />
                              {doc.label}: {doc.originalName}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <a
                      href={buildWhatsAppUrl(
                        selectedBooking.customerPhone,
                        `Hello ${selectedBooking.customerName}, regarding your GA Tours booking inquiry ${selectedBooking.reference} for ${selectedBooking.vehicleName}:`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp px-4 py-2 text-xs font-semibold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Customer
                    </a>
                    <a
                      href={`/api/bookings/${selectedBooking.id}/pdf`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-xs font-semibold text-ink"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </a>
                  </div>

                  {/* Internal Notes */}
                  <div className="mt-6 border-t border-border-soft pt-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                      Internal Staff Notes
                    </h3>
                    <div className="space-y-2 mb-3">
                      {selectedBooking.internalNotes.map((n) => (
                        <div key={n.id} className="rounded-xl bg-surface p-3 text-xs">
                          <p className="text-ink">{n.content}</p>
                          <p className="mt-1 text-[10px] text-ink-muted">{n.author} / {formatDateTime(n.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add follow-up note..."
                        className="flex-1 rounded-xl border border-border-soft bg-surface px-3 py-2 text-xs outline-none focus:border-forest"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!noteDraft.trim()) return;
                          const updated = data.bookings.map((item) =>
                            item.id === selectedBooking.id
                              ? {
                                  ...item,
                                  internalNotes: [
                                    ...item.internalNotes,
                                    {
                                      id: generateId("note"),
                                      author: adminName || "Admin",
                                      content: noteDraft.trim(),
                                      createdAt: new Date().toISOString(),
                                    },
                                  ],
                                }
                              : item
                          );
                          setNoteDraft("");
                          saveSection("bookings", updated, `Added internal note to ${selectedBooking.reference}.`);
                        }}
                        className="rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-forest"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* FLEET */}
        {tab === "fleet" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-ink">
                  Vehicle Fleet Management
                </h1>
                <p className="mt-1 text-sm text-ink-muted">
                  Edit descriptions, pricing, featured homepage placement, active status, or archive vehicles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => saveSection("vehicles", data.vehicles, "Saved vehicle fleet updates.")}
                className="rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white hover:bg-forest-light"
              >
                Save All Fleet Edits
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {data.vehicles.map((v) => (
                <div
                  key={v.id}
                  className={cn(
                    "rounded-2xl border bg-white p-5 shadow-sm",
                    v.archived ? "border-amber-200 opacity-75" : "border-border-soft"
                  )}
                >
                  <div className="flex gap-4">
                    <img src={v.image} alt={v.name} className="h-24 w-32 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) => updateVehicleField(v.id, "name", e.target.value)}
                        className="w-full rounded-lg border border-border-soft px-3 py-1.5 text-sm font-bold text-ink"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={v.startingPrice || ""}
                          placeholder="Price / Quote"
                          onChange={(e) => updateVehicleField(v.id, "startingPrice", e.target.value)}
                          className="w-1/2 rounded-lg border border-border-soft px-2.5 py-1 text-xs"
                        />
                        <span className="inline-flex items-center rounded-lg bg-surface-alt px-2.5 py-1 text-[11px] font-semibold text-ink-muted">
                          {formatServiceName(v.service)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={v.tagline}
                    onChange={(e) => updateVehicleField(v.id, "tagline", e.target.value)}
                    className="mt-3 w-full rounded-lg border border-border-soft px-3 py-2 text-xs text-ink-muted"
                  />
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleVehicleFlag(v.id, "featured")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold border",
                        v.featured ? "bg-accent-soft border-accent text-accent-dark" : "bg-white border-border-soft text-ink-muted"
                      )}
                    >
                      <Star className="h-3 w-3" />
                      {v.featured ? "Featured" : "Not Featured"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVehicleFlag(v.id, "active")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold border",
                        v.active ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-surface border-border-soft text-ink-muted"
                      )}
                    >
                      {v.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {v.active ? "Active" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVehicleFlag(v.id, "archived")}
                      className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
                    >
                      <Archive className="h-3 w-3" />
                      {v.archived ? "Restore" : "Archive"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* HOMEPAGE & CMS */}
        {tab === "cms" && (
          <div className="space-y-8">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-ink">
                Homepage & Website CMS
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Update hero copy, reorder or hide homepage sections, and edit About / Policy content without touching code.
              </p>
            </div>

            {/* Hero Editor */}
            <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-ink">Hero Section</h2>
                <button
                  type="button"
                  onClick={() => saveSection("hero", data.hero, "Published Hero section updates.")}
                  className="rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white"
                >
                  Save & Publish Hero
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Eyebrow Label</label>
                  <input
                    type="text"
                    value={data.hero.eyebrow}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, eyebrow: e.target.value } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Alignment</label>
                  <select
                    value={data.hero.alignment}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, alignment: e.target.value as "left" | "center" } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                  >
                    <option value="left">Left Aligned</option>
                    <option value="center">Center Aligned</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Headline</label>
                  <input
                    type="text"
                    value={data.hero.headline}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, headline: e.target.value } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Subheadline</label>
                  <textarea
                    rows={2}
                    value={data.hero.subheadline}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, subheadline: e.target.value } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Primary Button Label</label>
                  <input
                    type="text"
                    value={data.hero.primaryCtaLabel}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, primaryCtaLabel: e.target.value } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">Secondary Button Label</label>
                  <input
                    type="text"
                    value={data.hero.secondaryCtaLabel}
                    onChange={(e) => setData({ ...data, hero: { ...data.hero, secondaryCtaLabel: e.target.value } })}
                    className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Section Reorder & Visibility */}
            <div className="rounded-2xl border border-border-soft bg-white p-6">
              <h2 className="font-serif text-xl font-semibold text-ink mb-4">
                Homepage Section Order & Visibility
              </h2>
              <div className="space-y-2.5">
                {[...data.homepageSections]
                  .sort((a, b) => a.order - b.order)
                  .map((sec, idx, arr) => (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between rounded-xl border border-border-soft bg-surface px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-ink-muted w-5">{idx + 1}.</span>
                        <span className="text-sm font-semibold text-ink">{sec.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveHomepageSection(idx, -1)}
                          className="rounded-lg border border-border-soft bg-white p-1.5 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => moveHomepageSection(idx, 1)}
                          className="rounded-lg border border-border-soft bg-white p-1.5 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = data.homepageSections.map((s) =>
                              s.id === sec.id ? { ...s, visible: !s.visible } : s
                            );
                            saveSection("homepageSections", updated, `${sec.label} set to ${sec.visible ? "hidden" : "visible"}.`);
                          }}
                          className={cn(
                            "ml-2 rounded-full px-3 py-1 text-[11px] font-semibold",
                            sec.visible ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                          )}
                        >
                          {sec.visible ? "Published" : "Hidden"}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* GALLERY */}
        {tab === "gallery" && (
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-ink">Gallery Management</h1>
              <p className="mt-1 text-sm text-ink-muted">Add, feature, hide, or remove approved fleet, tour, and wedding photos.</p>
            </div>

            <div className="rounded-2xl border border-border-soft bg-white p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">Add Gallery Item</h2>
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  value={newGalTitle}
                  onChange={(e) => setNewGalTitle(e.target.value)}
                  placeholder="Title"
                  className="rounded-xl border border-border-soft bg-surface px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newGalCaption}
                  onChange={(e) => setNewGalCaption(e.target.value)}
                  placeholder="Caption"
                  className="rounded-xl border border-border-soft bg-surface px-3 py-2 text-xs"
                />
                <select
                  value={newGalCat}
                  onChange={(e) => setNewGalCat(e.target.value as GalleryCategory)}
                  className="rounded-xl border border-border-soft bg-surface px-3 py-2 text-xs"
                >
                  <option>Vehicles</option>
                  <option>Tourism</option>
                  <option>Weddings</option>
                  <option>Events</option>
                  <option>Company</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!newGalTitle.trim()) return;
                    const item: GalleryItem = {
                      id: generateId("gal"),
                      title: newGalTitle.trim(),
                      caption: newGalCaption.trim() || "Approved GA Tours photo",
                      category: newGalCat,
                      image: newGalImage,
                      alt: newGalTitle.trim(),
                      featured: true,
                      visible: true,
                      order: data.gallery.length + 1,
                    };
                    setNewGalTitle("");
                    setNewGalCaption("");
                    saveSection("gallery", [item, ...data.gallery], "Added new gallery photo.");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-forest"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Photo
                </button>
              </div>
              <div className="mt-2">
                <label className="text-[11px] text-ink-muted mr-2">Image path:</label>
                <select
                  value={newGalImage}
                  onChange={(e) => setNewGalImage(e.target.value)}
                  className="rounded-lg border border-border-soft bg-surface px-2.5 py-1 text-xs"
                >
                  <option value="/images/toyota-hiace.jpg">Toyota HiAce</option>
                  <option value="/images/toyota-aqua.jpg">Toyota Aqua</option>
                  <option value="/images/suzuki-wagon-r-01.jpg">Wagon R 01</option>
                  <option value="/images/suzuki-wagon-r-02.jpg">Wagon R 02</option>
                  <option value="/images/mercedes-benz-sedan.jpg">Mercedes-Benz Sedan</option>
                  <option value="/images/toyota-prado.jpg">Toyota Prado</option>
                  <option value="/images/tourism-highlands.jpg">Sri Lanka Highlands</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.gallery.map((item) => (
                <div key={item.id} className="overflow-hidden rounded-2xl border border-border-soft bg-white shadow-sm">
                  <img src={item.image} alt={item.alt} className="aspect-[4/3] w-full object-cover" />
                  <div className="p-4">
                    <p className="text-[10px] font-bold uppercase text-accent-dark">{item.category}</p>
                    <p className="font-serif text-lg font-semibold text-ink">{item.title}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = data.gallery.map((g) => (g.id === item.id ? { ...g, visible: !g.visible } : g));
                          saveSection("gallery", updated, "Updated gallery visibility.");
                        }}
                        className="rounded-full border border-border-soft px-3 py-1 text-[11px] font-semibold"
                      >
                        {item.visible ? "Visible" : "Hidden"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = data.gallery.filter((g) => g.id !== item.id);
                          saveSection("gallery", updated, "Removed gallery photo.");
                        }}
                        className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FEEDBACK */}
        {tab === "feedback" && (
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-ink">Feedback Moderation</h1>
              <p className="mt-1 text-sm text-ink-muted">Approve, reject, or publish customer reviews before they appear publicly.</p>
            </div>
            <div className="space-y-4">
              {data.testimonials.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border-soft bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{t.customerName} <span className="font-normal text-xs text-ink-muted">/ {t.location}</span></p>
                      <p className="text-xs text-ink-muted">{formatServiceName(t.service)} / {t.rating} Stars</p>
                    </div>
                    <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", t.status === "Approved" ? "bg-emerald-50 text-emerald-700" : t.status === "Pending" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>
                      {t.status} {t.published ? "/ Published" : "/ Hidden"}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-ink-muted">“{t.message}”</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const updated = data.testimonials.map((x) =>
                          x.id === t.id ? { ...x, status: "Approved" as const, published: true } : x
                        );
                        saveSection("testimonials", updated, `Approved & published review from ${t.customerName}.`);
                      }}
                      className="rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Approve & Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = data.testimonials.map((x) =>
                          x.id === t.id ? { ...x, status: "Rejected" as const, published: false } : x
                        );
                        saveSection("testimonials", updated, `Rejected review from ${t.customerName}.`);
                      }}
                      className="rounded-full border border-border-soft px-3.5 py-1.5 text-xs font-semibold text-ink-muted"
                    >
                      Reject / Hide
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SEO & SETTINGS */}
        {tab === "seo" && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-ink">SEO & General Settings</h1>
                <p className="mt-1 text-sm text-ink-muted">Configure contact details, WhatsApp numbers, and per-page SEO metadata.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  saveSection("settings", data.settings, "Updated site settings.");
                }}
                className="rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white"
              >
                Save Settings
              </button>
            </div>

            <div className="rounded-2xl border border-border-soft bg-white p-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Company Name</label>
                <input
                  type="text"
                  value={data.settings.companyName}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, companyName: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Telephone</label>
                <input
                  type="text"
                  value={data.settings.phone}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, phone: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Email</label>
                <input
                  type="email"
                  value={data.settings.email}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, email: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Default WhatsApp Number</label>
                <input
                  type="text"
                  value={data.settings.whatsappDefault}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, whatsappDefault: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Rent a Car WhatsApp</label>
                <input
                  type="text"
                  value={data.settings.whatsappRentACar}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, whatsappRentACar: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Tourism WhatsApp</label>
                <input
                  type="text"
                  value={data.settings.whatsappTourism}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, whatsappTourism: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink-muted">Address</label>
                <input
                  type="text"
                  value={data.settings.address}
                  onChange={(e) => setData({ ...data, settings: { ...data.settings, address: e.target.value } })}
                  className="w-full rounded-xl border border-border-soft bg-surface px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-ink">Page SEO Metadata</h2>
                <button
                  type="button"
                  onClick={() => saveSection("seo", data.seo, "Saved SEO metadata.")}
                  className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white"
                >
                  Save SEO
                </button>
              </div>
              <div className="space-y-4">
                {data.seo.map((entry, idx) => (
                  <div key={entry.path} className="rounded-xl border border-border-soft bg-surface p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-forest">{entry.path}</span>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                        <input
                          type="checkbox"
                          checked={entry.indexable}
                          onChange={(e) => {
                            const updated = [...data.seo];
                            updated[idx] = { ...entry, indexable: e.target.checked };
                            setData({ ...data, seo: updated });
                          }}
                        />
                        Indexable
                      </label>
                    </div>
                    <input
                      type="text"
                      value={entry.title}
                      onChange={(e) => {
                        const updated = [...data.seo];
                        updated[idx] = { ...entry, title: e.target.value };
                        setData({ ...data, seo: updated });
                      }}
                      className="w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-xs font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={entry.description}
                      onChange={(e) => {
                        const updated = [...data.seo];
                        updated[idx] = { ...entry, description: e.target.value };
                        setData({ ...data, seo: updated });
                      }}
                      className="w-full rounded-lg border border-border-soft bg-white px-3 py-1.5 text-xs text-ink-muted"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MESSAGES */}
        {tab === "messages" && (
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-ink">Contact Messages</h1>
              <p className="mt-1 text-sm text-ink-muted">Messages submitted through the public Contact Us form.</p>
            </div>
            {data.contactMessages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-soft bg-white p-12 text-center text-sm text-ink-muted">
                No contact messages yet.
              </div>
            ) : (
              <div className="space-y-4">
                {data.contactMessages.map((msg) => (
                  <div key={msg.id} className="rounded-2xl border border-border-soft bg-white p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-bold text-ink">{msg.name} / <span className="text-xs font-normal text-ink-muted">{msg.phone}</span></p>
                        <p className="text-xs font-semibold text-accent-dark">{msg.subject}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = data.contactMessages.map((m) =>
                            m.id === msg.id ? { ...m, status: "Replied" as const } : m
                          );
                          saveSection("contactMessages", updated, `Marked message from ${msg.name} as Replied.`);
                        }}
                        className="rounded-full border border-border-soft px-3 py-1 text-xs font-semibold"
                      >
                        {msg.status}
                      </button>
                    </div>
                    <p className="mt-3 text-sm text-ink-muted">{msg.message}</p>
                    <p className="mt-2 text-[10px] text-ink-muted">{formatDateTime(msg.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
