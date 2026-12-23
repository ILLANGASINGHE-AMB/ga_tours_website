"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Car,
  FileEdit,
  Image as ImageIcon,
  MessageSquareHeart,
  Settings,
  Palette,
  LayoutTemplate,
  LogOut,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { useAdminUi } from "@/components/admin/AdminUi";
import { FleetEditor } from "@/components/admin/FleetEditor";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";
import type {
  Database,
  GalleryCategory,
  GalleryItem,
  Vehicle,
} from "@/types/cms";
import {
  cn,
  formatDateTime,
  formatServiceName,
  generateId,
} from "@/lib/utils";

type AdminData = Omit<Database, "users">;
type Tab =
  | "dashboard"
  | "fleet"
  | "cms"
  | "appearance"
  | "content"
  | "gallery"
  | "feedback"
  | "seo";

export function AdminClient() {
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const { notify, confirmDelete } = useAdminUi();

  // Login state
  const [email, setEmail] = useState("admin@gatours.lk");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Gallery new item
  const [newGalTitle, setNewGalTitle] = useState("");
  const [newGalCaption, setNewGalCaption] = useState("");
  const [newGalCat, setNewGalCat] = useState<GalleryCategory>("Vehicles");
  const [newGalImage, setNewGalImage] = useState("/images/toyota-hiace.jpg");
  const [showAddGal, setShowAddGal] = useState(false);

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

  // Phones: slide the top bar away while scrolling down (the page header then moves to the top edge)
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 60 || y < last - 6) setBarHidden(false);
      else if (y > last + 6) setBarHidden(true);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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
      const err = (await res.json().catch(() => null)) as { error?: string } | null;
      notify("error", err?.error || "Failed to save changes.");
      return false;
    }
    const json = (await res.json()) as { data: AdminData };
    setData(json.data);
    notify("success", summary || "Changes saved.");
    return true;
  }

  if (loading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-ink px-6" role="status" aria-live="polite">
        <style>{`
          @keyframes gaAdminRing{to{transform:rotate(360deg)}}
          @keyframes gaAdminBar{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
          @keyframes gaAdminIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
          @keyframes gaAdminGlow{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:.6;transform:scale(1.08)}}
          @media (prefers-reduced-motion: reduce){.ga-admin-load *{animation:none!important}}
        `}</style>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/30 blur-3xl"
          style={{ animation: "gaAdminGlow 3.2s ease-in-out infinite" }}
        />
        <div className="ga-admin-load relative flex flex-col items-center text-center" style={{ animation: "gaAdminIn .6s ease-out both" }}>
          <div className="relative flex h-28 w-28 items-center justify-center">
            <span
              className="absolute inset-0 rounded-full border-2 border-white/10 border-t-accent"
              style={{ animation: "gaAdminRing 1.1s linear infinite" }}
            />
            <span className="absolute inset-3 rounded-full bg-white/95 shadow-lg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/ga-tours-logo.png" alt="GA Tours" className="relative h-14 w-14 object-contain" />
          </div>
          <h1 className="mt-6 text-lg font-semibold tracking-wide text-white">GA Tours Admin</h1>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-white/60">Preparing your dashboard</p>
          <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/5 rounded-full bg-accent" style={{ animation: "gaAdminBar 1.4s ease-in-out infinite" }} />
          </div>
        </div>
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
    { id: "fleet", label: "Fleet", icon: Car },
    { id: "cms", label: "Homepage & CMS", icon: FileEdit },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "content", label: "Pages & Sections", icon: LayoutTemplate },
    { id: "gallery", label: "Gallery", icon: ImageIcon },
    {
      id: "feedback",
      label: "Feedback",
      icon: MessageSquareHeart,
      count: data.testimonials.filter((t) => t.status === "Pending").length || undefined,
    },
    { id: "seo", label: "SEO & Settings", icon: Settings },
  ];

  // Dashboard Metrics computed dynamically from DB
  const stats = [
    { label: "Active Vehicles", value: data.vehicles.filter((v) => v.active && !v.archived).length },
    { label: "Published Reviews", value: data.testimonials.filter((t) => t.published && t.status === "Approved").length },
    { label: "Pending Reviews", value: data.testimonials.filter((t) => t.status === "Pending").length },
    { label: "Visible Gallery Photos", value: data.gallery.filter((g) => g.visible).length },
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
    <div className="admin-root min-h-screen bg-surface flex flex-col lg:flex-row" style={{ "--bar": barHidden && !menuOpen ? "0px" : "2.75rem" } as React.CSSProperties}>
      {/* Sidebar (desktop) / one slim top bar with menu (mobile) */}
      <aside className={cn("sticky top-0 z-50 flex w-full shrink-0 flex-col bg-ink text-white transition-transform duration-200 lg:h-screen lg:w-64 lg:translate-y-0 lg:self-start lg:overflow-y-auto", barHidden && !menuOpen && "-translate-y-full")}>
        <div className="flex h-11 items-center justify-between gap-2 border-b border-white/10 pl-4 pr-2 lg:h-auto lg:px-5 lg:py-4">
          {/* desktop: logo block */}
          <div className="hidden lg:flex lg:flex-col lg:items-start lg:gap-1.5">
            <div className="inline-block rounded-xl bg-white px-2.5 py-1.5">
              <img src="/images/ga-tours-logo.png" alt="GA Tours logo" className="h-8 w-auto object-contain" />
            </div>
            <p className="text-[10px] uppercase leading-tight tracking-wider text-white/60">CMS Admin · {adminName}</p>
          </div>
          {/* mobile: small logo + label */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="inline-block rounded-md bg-white px-1.5 py-0.5">
              <img src="/images/ga-tours-logo.png" alt="GA Tours logo" className="h-6 w-auto object-contain" />
            </div>
            <p className="text-[10px] uppercase tracking-wider text-white/60">CMS Admin</p>
          </div>
          <div className="flex shrink-0 items-center lg:hidden">
            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 top-11 z-40 bg-black/50 lg:hidden"
          />
        )}

        <div
          className={cn(
            "z-50 flex-col justify-between bg-ink",
            menuOpen
              ? "absolute inset-x-0 top-11 flex max-h-[calc(100dvh-2.75rem)] overflow-y-auto border-t border-white/10 shadow-2xl"
              : "hidden",
            "lg:static lg:flex lg:max-h-none lg:flex-1 lg:overflow-visible lg:border-0 lg:shadow-none"
          )}
        >
          <div className="flex items-center gap-3 px-4 pt-4 lg:hidden">
            <div className="inline-block rounded-lg bg-white px-2 py-1">
              <img src="/images/ga-tours-logo.png" alt="GA Tours logo" className="h-6 w-auto object-contain" />
            </div>
            <p className="text-[10px] uppercase tracking-wider text-white/60">CMS Admin</p>
          </div>
          <nav className="flex flex-col gap-1 p-3">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMenuOpen(false);
                  window.scrollTo({ top: 0 });
                }}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold transition lg:py-2.5 lg:text-xs",
                  tab === item.id
                    ? "bg-accent text-ink"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-3 lg:gap-2.5">
                  <item.icon className="h-5 w-5 lg:h-4 lg:w-4" />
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

          <div className="flex flex-col gap-2 border-t border-white/10 p-4">
            <p className="px-1 text-[11px] text-white/50 lg:hidden">Signed in as {adminName}</p>
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-3 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white lg:py-2.5 lg:text-xs"
            >
              <ExternalLink className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              View Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold text-red-300 hover:bg-white/5 lg:py-2.5 lg:text-xs"
            >
              <LogOut className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-5 sm:p-8">
        {tab === "appearance" && <AppearanceEditor />}
        {tab === "content" && <ContentEditor />}

        {/* DASHBOARD */}
        {tab === "dashboard" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between gap-3 lg:flex-wrap lg:gap-4 sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
              <div className="min-w-0">
                <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">
                  Dashboard Overview
                </h1>
                <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
                  Real-time metrics calculated from stored records.
                </p>
              </div>
              <Link
                href="/"
                target="_blank"
                className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-ink hover:border-ink max-lg:hidden"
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

            <div className="grid gap-6">
              <div className="rounded-2xl border border-border-soft bg-white p-6">
                <h2 className="font-serif text-xl font-semibold text-ink mb-4">
                  Recent Activity Log
                </h2>
                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {data.activityLogs.slice(0, 10).map((log) => (
                    <div key={log.id} className="border-b border-border-soft pb-3 last:border-0">
                      <p className="text-xs font-bold text-ink">
                        {log.action} <span className="font-normal text-ink-muted">· {log.entity}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{log.detail}</p>
                      <p className="mt-1 text-[10px] text-ink-muted/70">
                        {log.actor} · {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FLEET */}
        {tab === "fleet" && (
          <FleetEditor
            vehicles={data.vehicles}
            onChange={(vehicles) => setData({ ...data, vehicles })}
            onSave={(vehicles) => saveSection("vehicles", vehicles, "Fleet saved and live.")}
          />
        )}

        {/* HOMEPAGE & CMS */}
        {tab === "cms" && (
          <div className="space-y-8">
            <div className="sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
              <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">
                Homepage & Website CMS
              </h1>
              <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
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
            {/* Title + add form stay pinned together (desktop); on phones they scroll normally to save space */}
            <div className="max-lg:contents lg:sticky lg:top-0 lg:z-30 lg:-mx-8 lg:-mt-8 lg:border-b lg:border-border-soft lg:bg-surface lg:px-8 lg:pb-4 lg:pt-8 lg:space-y-3">
              <div className="min-w-0 max-lg:sticky max-lg:top-[var(--bar,2.75rem)] max-lg:z-30 max-lg:-mx-5 max-lg:-mt-5 max-lg:border-b max-lg:border-border-soft max-lg:bg-surface/95 max-lg:px-4 max-lg:py-2 max-lg:backdrop-blur max-lg:transition-[top] max-lg:duration-200 sm:max-lg:-mx-8 sm:max-lg:px-8">
                <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">Gallery Management</h1>
                <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">Add, feature, hide, or remove approved fleet, tour, and wedding photos.</p>
              </div>

            <div className="rounded-2xl border border-border-soft bg-white">
              <button
                type="button"
                onClick={() => setShowAddGal((o) => !o)}
                aria-expanded={showAddGal}
                className="flex w-full items-center justify-between px-4 py-3 text-left lg:hidden"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Plus className="h-4 w-4" /> Add new photo
                </span>
                <ArrowDown className={cn("h-4 w-4 text-ink-muted transition", showAddGal && "rotate-180")} />
              </button>
              <div className={cn("p-4 pt-2 lg:block lg:p-5", showAddGal ? "block" : "hidden")}>
                <h2 className="mb-3 hidden text-xs font-bold uppercase tracking-wider text-ink-muted lg:block">Add Gallery Item</h2>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
                  <input
                    type="text"
                    value={newGalTitle}
                    onChange={(e) => setNewGalTitle(e.target.value)}
                    placeholder="Title"
                    className="col-span-2 rounded-xl border border-border-soft bg-surface px-3 py-2.5 text-base lg:col-span-1 lg:py-2 lg:text-xs"
                  />
                  <input
                    type="text"
                    value={newGalCaption}
                    onChange={(e) => setNewGalCaption(e.target.value)}
                    placeholder="Caption"
                    className="col-span-2 rounded-xl border border-border-soft bg-surface px-3 py-2.5 text-base lg:col-span-1 lg:py-2 lg:text-xs"
                  />
                  <select
                    value={newGalCat}
                    onChange={(e) => setNewGalCat(e.target.value as GalleryCategory)}
                    className="rounded-xl border border-border-soft bg-surface px-3 py-2.5 text-base lg:py-2 lg:text-xs"
                  >
                    <option>Vehicles</option>
                    <option>Tourism</option>
                    <option>Weddings</option>
                    <option>Events</option>
                    <option>Company</option>
                  </select>
                  <select
                    value={newGalImage}
                    onChange={(e) => setNewGalImage(e.target.value)}
                    aria-label="Image"
                    className="rounded-xl border border-border-soft bg-surface px-3 py-2.5 text-base lg:order-last lg:col-span-2 lg:py-2 lg:text-xs"
                  >
                    <option value="/images/toyota-hiace.jpg">Toyota HiAce</option>
                    <option value="/images/toyota-aqua.jpg">Toyota Aqua</option>
                    <option value="/images/suzuki-wagon-r-01.jpg">Wagon R 01</option>
                    <option value="/images/suzuki-wagon-r-02.jpg">Wagon R 02</option>
                    <option value="/images/mercedes-benz-sedan.jpg">Mercedes-Benz Sedan</option>
                    <option value="/images/toyota-prado.jpg">Toyota Prado</option>
                    <option value="/images/tourism-highlands.jpg">Sri Lanka Highlands</option>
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
                      setShowAddGal(false);
                      saveSection("gallery", [item, ...data.gallery], "Added new gallery photo.");
                    }}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest lg:col-span-1 lg:py-2 lg:text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Photo
                  </button>
                </div>
              </div>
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
                        aria-label="Delete photo"
                        onClick={async () => {
                          if (!(await confirmDelete({ title: "Delete this photo?", message: `"${item.title}" will be removed from the gallery.` }))) return;
                          const updated = data.gallery.filter((g) => g.id !== item.id);
                          saveSection("gallery", updated, "Photo deleted from gallery.");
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
            <div className="sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
              <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">Feedback Moderation</h1>
              <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">Approve, reject, or publish customer reviews before they appear publicly.</p>
            </div>
            <div className="space-y-4">
              {data.testimonials.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border-soft bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{t.customerName} <span className="font-normal text-xs text-ink-muted">· {t.location}</span></p>
                      <p className="text-xs text-ink-muted">{formatServiceName(t.service)} · {t.rating} Stars</p>
                    </div>
                    <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", t.status === "Approved" ? "bg-emerald-50 text-emerald-700" : t.status === "Pending" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>
                      {t.status} {t.published ? "· Published" : "· Hidden"}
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
            <div className="flex items-center justify-between gap-3 lg:flex-wrap lg:gap-4 sticky top-[var(--bar,2.75rem)] z-30 -mx-5 -mt-5 border-b border-border-soft bg-surface/95 px-4 py-2 backdrop-blur transition-[top] duration-200 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pb-3 sm:pt-5 lg:top-0 lg:pb-4 lg:pt-8">
              <div className="min-w-0">
                <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">SEO & General Settings</h1>
                <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">Configure contact details, WhatsApp numbers, and per-page SEO metadata.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  saveSection("settings", data.settings, "Updated site settings.");
                }}
                className="shrink-0 rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white lg:px-5 lg:py-2.5"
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
      </main>
    </div>
  );
}
