"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Car,
  Briefcase,
  Compass,
  KeyRound,
  PartyPopper,
  MapPin,
  Info,
  Image as ImageIcon,
  IdCard,
  MessageSquareHeart,
  Settings,
  Palette,
  LayoutTemplate,
  LogOut,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { useAdminUi } from "@/components/admin/AdminUi";
import { useSiteImage } from "@/components/SiteImagesProvider";
import { ChangePasswordButton } from "@/components/admin/ChangePassword";
import { TwoFactorButton } from "@/components/admin/TwoFactor";
import { FleetEditor } from "@/components/admin/FleetEditor";
import { ServicesEditor } from "@/components/admin/ServicesEditor";
import { TourismCardsEditor } from "@/components/admin/TourismCardsEditor";
import { TourismPageEditor } from "@/components/admin/TourismPageEditor";
import { mergeTourismPage } from "@/lib/tourismPage";
import { RentCarPageEditor } from "@/components/admin/RentCarPageEditor";
import { mergeRentCarPage } from "@/lib/rentCarPage";
import { EventsPageEditor } from "@/components/admin/EventsPageEditor";
import { mergeEventsPage } from "@/lib/eventsPage";
import { DestinationsEditor } from "@/components/admin/DestinationsEditor";
import { GalleryEditor } from "@/components/admin/GalleryEditor";
import { AboutEditor } from "@/components/admin/AboutEditor";
import { CustomerDetailsPanel } from "@/components/admin/CustomerDetailsPanel";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";
import type {
  Database,
  Vehicle,
} from "@/types/cms";
import {
  cn,
  formatDateTime,
  formatServiceName,
} from "@/lib/utils";

type AdminData = Omit<Database, "users">;
type SaveSection = keyof Omit<AdminData, "activityLogs"> | "destinations" | "exploreSection" | "aboutSection";
type Tab =
  | "dashboard"
  | "fleet"
  | "services"
  | "tourism"
  | "rent-a-car-page"
  | "events-page"
  | "destinations"
  | "about"
  | "appearance"
  | "content"
  | "gallery"
  | "customers"
  | "feedback"
  | "seo";

export function AdminClient() {
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [customerCount, setCustomerCount] = useState<number | undefined>(undefined);
  const handleCustomerCountChange = useCallback((count: number) => {
    setCustomerCount(count || undefined);
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const { notify, beginSave, finishSave } = useAdminUi();
  const siteImg = useSiteImage();

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginExiting, setLoginExiting] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const revisionsRef = useRef<Record<string, number>>({});
  const [code, setCode] = useState("");

  async function loadAdmin(options?: { silent?: boolean }) {
    if (!options?.silent) setLoading(true);
    try {
      const res = await fetch("/api/admin/data", { cache: "no-store" });
      if (res.status === 401) {
        setAuthed(false);
        setData(null);
        return false;
      }
      const json = (await res.json()) as {
        session: { name: string };
        data: AdminData;
      };
      if (options?.silent) {
        setLoginExiting(true);
        await new Promise((r) => window.setTimeout(r, 220));
        setLoginExiting(false);
      }
      setAuthed(true);
      setAdminName(json.session.name);
      revisionsRef.current = json.data.revisions ?? {};
      setData(json.data);
      fetch("/api/admin/customers", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((c: { records?: unknown[] } | null) => {
          if (c && Array.isArray(c.records)) {
            setCustomerCount(c.records.length || undefined);
          }
        })
        .catch(() => {});
      return true;
    } finally {
      if (!options?.silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  // Automatically sign out after 30 minutes of admin inactivity
  useEffect(() => {
    if (!authed) return;
    const IDLE_MS = 30 * 60 * 1000;
    let timer = window.setTimeout(() => {
      void fetch("/api/admin/auth", { method: "DELETE" }).finally(() => {
        setAuthed(false);
        setData(null);
        setPassword("");
        notify("info", "Signed out after 30 minutes of inactivity.");
      });
    }, IDLE_MS);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void fetch("/api/admin/auth", { method: "DELETE" }).finally(() => {
          setAuthed(false);
          setData(null);
          setPassword("");
          notify("info", "Signed out after 30 minutes of inactivity.");
        });
      }, IDLE_MS);
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [authed, notify]);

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
        body: JSON.stringify(needsCode ? { email, password, code } : { email, password }),
      });
      const json = (await res.json()) as { error?: string; needsCode?: boolean };
      if (json.needsCode) {
        setNeedsCode(true);
        if (!res.ok) {
          setCode("");
          throw new Error(json.error || "Sign in failed.");
        }
        return;
      }
      if (!res.ok) throw new Error(json.error || "Sign in failed.");
      setNeedsCode(false);
      setCode("");
      await loadAdmin({ silent: true });
    } catch (err) {
      setLoginExiting(false);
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

  async function saveSection(
    section: SaveSection,
    value: unknown,
    summary?: string
  ) {
    beginSave("Saving changes…");
    try {
      const res = await fetch("/api/admin/data", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // The revision this section had when it was loaded: the server refuses the save if someone
        // else changed the section since, instead of silently overwriting their work.
        body: JSON.stringify({ section, value, summary, baseRevision: revisionsRef.current[section] ?? 0 }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        const msg = err?.error || "Failed to save changes.";
        finishSave(false, msg);
        notify("error", msg);
        return false;
      }
      const json = (await res.json()) as { data: AdminData };
      revisionsRef.current = json.data.revisions ?? {};
      setData(json.data);
      const okMsg = summary || "Changes saved.";
      finishSave(true, "Saved & live");
      notify("success", okMsg);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save changes.";
      finishSave(false, msg);
      notify("error", msg);
      return false;
    }
  }

  if (loading) {
    return (
      <div className="admin-root ga-admin-login-screen min-h-screen flex items-center justify-center bg-surface px-4 py-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-ink/15 border-t-ink" />
          <p className="text-xs font-medium tracking-wide text-ink-muted">
            Loading Admin Portal…
          </p>
        </div>
      </div>
    );
  }

  if (!authed || !data) {
    return (
      <div className="admin-root ga-admin-login-screen min-h-screen flex items-center justify-center bg-ink px-4 py-12">
        <div
          className={cn(
            "w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl",
            loginExiting ? "ga-admin-login-card-exit" : "ga-admin-login-card"
          )}
        >
          <div className="mb-6 ga-admin-login-item" style={{ animationDelay: "60ms" }}>
            <img
              src={siteImg("adminLogo")}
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

          <div
            className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 ga-admin-login-item"
            style={{ animationDelay: "120ms" }}
          >
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
              Protected Admin Area
            </p>
            <p className="mt-1 text-amber-900/80">Sign in with your administrator account.</p>
          </div>

          {loginError && (
            <p className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700 ga-admin-tab-enter">
              {loginError}
            </p>
          )}

          <form
            onSubmit={handleLogin}
            className="space-y-4 ga-admin-login-item"
            style={{ animationDelay: "180ms" }}
          >
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Admin Email
              </label>
              <input
                required
                type="email"
                autoComplete="username"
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                readOnly={needsCode}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            {needsCode && (
              <div className="ga-admin-tab-enter">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Verification Code
                </label>
                <input
                  required
                  autoFocus
                  inputMode="text"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6-digit code or recovery code"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm tracking-widest outline-none focus:border-forest focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Open your authenticator app and enter the current code.{" "}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => {
                      setNeedsCode(false);
                      setCode("");
                      setLoginError(null);
                    }}
                  >
                    Start over
                  </button>
                </p>
              </div>
            )}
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
            className="mt-6 block text-center text-xs font-medium text-ink-muted hover:text-ink ga-admin-login-item"
            style={{ animationDelay: "240ms" }}
          >
            ← Return to Public Website
          </Link>
        </div>
      </div>
    );
  }

  type NavItem = { id: Tab; label: string; icon: typeof LayoutDashboard; hint: string; count?: number };
  const pendingFeedback = data.testimonials.filter((t) => t.status === "Pending").length || undefined;
  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: "Overview",
      items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard, hint: "Stats & quick shortcuts" }],
    },
    {
      title: "Vehicles & Prices",
      items: [
        { id: "fleet", label: "Fleet & Prices", icon: Car, hint: "Local/Foreign prices, photos & specs" },
        { id: "services", label: "Services & Cards", icon: Briefcase, hint: "Service sections & assigned vehicles" },
      ],
    },
    {
      title: "Service Pages (Text & FAQs)",
      items: [
        { id: "rent-a-car-page", label: "Rent a Car Page", icon: KeyRound, hint: "Headings, calculator wording & FAQs" },
        { id: "tourism", label: "Tourism Page", icon: Compass, hint: "Hero, tour cards, form text & FAQs" },
        { id: "events-page", label: "Wedding & Events Page", icon: PartyPopper, hint: "Hero, occasions, form text & FAQs" },
      ],
    },
    {
      title: "Website Content & Photos",
      items: [
        { id: "content", label: "Homepage", icon: LayoutTemplate, hint: "Hero slides, menus & site images" },
        { id: "destinations", label: "Explore Sri Lanka", icon: MapPin, hint: "Destinations & travel photos" },
        { id: "gallery", label: "Gallery", icon: ImageIcon, hint: "Company & vehicle photo gallery" },
        { id: "about", label: "About Us", icon: Info, hint: "Company story, stats & photos" },
      ],
    },
    {
      title: "Customers",
      items: [
        { id: "customers", label: "Customer Details", icon: IdCard, hint: "Bookings, NIC photos & expiry", count: customerCount },
        { id: "feedback", label: "Reviews & Feedback", icon: MessageSquareHeart, hint: "Approve or hide customer reviews", count: pendingFeedback },
      ],
    },
    {
      title: "Settings",
      items: [
        { id: "appearance", label: "Appearance & Logo", icon: Palette, hint: "Colors, splash screen & branding" },
        { id: "seo", label: "Contact & SEO", icon: Settings, hint: "Phone, WhatsApp, address & Google SEO" },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);

  // Dashboard Metrics computed dynamically from DB
  const stats = [
    { label: "Active Vehicles", value: data.vehicles.filter((v) => v.active && !v.archived).length },
    { label: "Services", value: (data.services ?? data.siteContent?.published?.services ?? []).length },
    { label: "Destinations", value: (data.siteContent?.published?.destinations ?? []).length },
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

  const homepageOrderPanel = (
    <>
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
    </>
  );

  return (
    <div className="admin-root ga-admin-shell min-h-screen bg-surface flex flex-col lg:flex-row" style={{ "--bar": barHidden && !menuOpen ? "0px" : "2.75rem" } as React.CSSProperties}>
      {/* Sidebar (desktop) / one slim top bar with menu (mobile) */}
      <aside className={cn("ga-admin-sidebar sticky top-0 z-50 flex w-full shrink-0 flex-col bg-ink text-white transition-transform duration-200 lg:h-[100dvh] lg:w-64 lg:translate-y-0 lg:self-start lg:overflow-hidden", barHidden && !menuOpen && "-translate-y-full")}>
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 pl-4 pr-2 lg:h-auto lg:px-5 lg:py-3.5">
          {/* desktop: logo block */}
          <div className="hidden lg:flex lg:flex-col lg:items-start lg:gap-1.5">
            <div className="inline-block rounded-xl bg-white px-2.5 py-1.5">
              <img src={siteImg("adminLogo")} alt="GA Tours logo" className="h-8 w-auto object-contain" />
            </div>
            <p className="text-[10px] uppercase leading-tight tracking-wider text-white/60">CMS Admin · {adminName}</p>
          </div>
          {/* mobile: small logo + label */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="inline-block rounded-md bg-white px-1.5 py-0.5">
              <img src={siteImg("adminLogo")} alt="GA Tours logo" className="h-6 w-auto object-contain" />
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
            "lg:static lg:flex lg:max-h-none lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:border-0 lg:shadow-none"
          )}
        >
          <div className="flex shrink-0 items-center gap-3 px-4 pt-4 lg:hidden">
            <div className="inline-block rounded-lg bg-white px-2 py-1">
              <img src={siteImg("adminLogo")} alt="GA Tours logo" className="h-6 w-auto object-contain" />
            </div>
            <p className="text-[10px] uppercase tracking-wider text-white/60">CMS Admin</p>
          </div>
          <nav className="ga-admin-nav flex flex-col gap-4 p-3 lg:min-h-0 lg:flex-1 lg:gap-2 lg:overflow-y-auto lg:overscroll-contain lg:py-2.5">
            {navGroups.map((group) => (
              <div key={group.title} className="flex flex-col gap-1 lg:gap-0.5">
                <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-white/40">{group.title}</p>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.hint}
                    onClick={() => {
                      setTab(item.id);
                      setMenuOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold transition lg:py-1.5 lg:text-xs",
                      tab === item.id ? "bg-accent text-ink" : "text-white/80 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3 lg:gap-2.5">
                      <item.icon className="h-5 w-5 shrink-0 lg:h-4 lg:w-4" />
                      <span className="min-w-0 text-left">
                        <span className="block truncate leading-tight">{item.label}</span>
                        <span
                          className={cn(
                            "block truncate text-[10px] font-normal leading-tight",
                            tab === item.id ? "text-ink/75" : "text-white/45"
                          )}
                        >
                          {item.hint}
                        </span>
                      </span>
                    </span>
                    {item.count ? (
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", tab === item.id ? "bg-ink text-white" : "bg-accent text-ink")}>
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="flex shrink-0 flex-col gap-2 border-t border-white/10 bg-ink p-4 lg:gap-1.5 lg:p-3">
            <p className="px-1 text-[11px] text-white/50 lg:hidden">Signed in as {adminName}</p>
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white lg:py-2 lg:text-xs"
            >
              <ExternalLink className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              View Public Site
            </Link>
            <ChangePasswordButton />
            <TwoFactorButton />
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 hover:text-white lg:py-2 lg:text-xs"
            >
              <LogOut className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ga-admin-main min-w-0 flex-1 p-5 sm:p-8">
        <div key={tab} className="ga-admin-tab-enter">
        {(tab === "rent-a-car-page" || tab === "tourism" || tab === "events-page") && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/40 bg-accent/15 px-4 py-3 text-xs text-ink">
            <span>
              <strong>Note:</strong> This page edits <strong>headings, button wording &amp; FAQs</strong> only. To change <strong>Local / Foreign prices or vehicle photos</strong>, open <strong>Fleet &amp; Prices</strong>.
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setTab("fleet");
                  window.scrollTo({ top: 0 });
                }}
                className="rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-forest"
              >
                Open Fleet &amp; Prices →
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("services");
                  window.scrollTo({ top: 0 });
                }}
                className="rounded-full border border-ink/25 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-ink"
              >
                Open Services →
              </button>
            </div>
          </div>
        )}
        {tab === "appearance" && <AppearanceEditor />}
        {tab === "content" && <ContentEditor orderPanel={homepageOrderPanel} />}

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
              {stats.map((s, idx) => (
                <div
                  key={s.label}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="ga-admin-stagger-card rounded-2xl border border-border-soft bg-white p-5 shadow-sm"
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

            <div>
              <h2 className="mb-3 font-serif text-xl font-semibold text-ink">Quick Find — Where to Edit</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    {
                      tab: "fleet" as Tab,
                      title: "Vehicle Prices & Specs",
                      desc: "Edit Local & Foreign daily prices, colors, seats & vehicle details",
                      badge: "Prices",
                      icon: Car,
                    },
                    {
                      tab: "fleet" as Tab,
                      title: "Vehicle Photos",
                      desc: "Upload, replace, or reorder main photos & cutouts for each vehicle",
                      badge: "Photos",
                      icon: ImageIcon,
                    },
                    {
                      tab: "gallery" as Tab,
                      title: "Gallery Photos",
                      desc: "Manage website gallery photos, titles & categories",
                      badge: "Photos",
                      icon: ImageIcon,
                    },
                    {
                      tab: "content" as Tab,
                      title: "Homepage & Site Images",
                      desc: "Hero slides, navigation menus, section order & logos",
                      badge: "Home",
                      icon: LayoutTemplate,
                    },
                    {
                      tab: "customers" as Tab,
                      title: "Customer Bookings & NICs",
                      desc: "View Local / Foreign bookings, NIC photos & link expiry",
                      badge: "Customers",
                      icon: IdCard,
                    },
                    {
                      tab: "seo" as Tab,
                      title: "Contact, WhatsApp & SEO",
                      desc: "Phone number, WhatsApp, address & Google search titles",
                      badge: "Settings",
                      icon: Settings,
                    },
                  ]
                ).map((q, idx) => (
                  <button
                    key={q.title}
                    type="button"
                    style={{ animationDelay: `${idx * 35}ms` }}
                    onClick={() => {
                      setTab(q.tab);
                      window.scrollTo({ top: 0 });
                    }}
                    className="ga-admin-stagger-card flex items-start gap-3 rounded-2xl border border-border-soft bg-white p-4 text-left transition hover:border-forest hover:shadow-sm"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest/10 text-forest">
                      <q.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">{q.title}</span>
                        <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                          {q.badge}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">{q.desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-3 font-serif text-xl font-semibold text-ink">All Sections</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {navItems
                  .filter((i) => i.id !== "dashboard")
                  .map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                      onClick={() => {
                        setTab(item.id);
                        window.scrollTo({ top: 0 });
                      }}
                      className="ga-admin-stagger-card flex items-center gap-3 rounded-2xl border border-border-soft bg-white p-4 text-left transition hover:border-ink hover:shadow-sm"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-ink">
                        <item.icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink">{item.label}</span>
                        <span className="block truncate text-xs text-ink-muted">{item.hint}</span>
                      </span>
                    </button>
                  ))}
              </div>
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
            services={data.services ?? data.siteContent?.published?.services ?? []}
            onChange={(vehicles) => setData({ ...data, vehicles })}
            onSave={(vehicles) => saveSection("vehicles", vehicles, "Fleet saved and live.")}
          />
        )}

        {/* SERVICES */}
        {tab === "services" && (
          <ServicesEditor
            services={data.services ?? data.siteContent?.published?.services ?? []}
            vehicles={data.vehicles}
            defaultWhatsapp={data.settings.whatsappDefault}
            onChange={(services) =>
              setData({
                ...data,
                services,
                siteContent: data.siteContent
                  ? {
                      ...data.siteContent,
                      published: { ...data.siteContent.published, services },
                    }
                  : data.siteContent,
              })
            }
            onVehiclesChange={(vehicles) => setData({ ...data, vehicles })}
            onSave={(services, summary) =>
              saveSection("services", services, summary || "Services saved and live.")
            }
            onSaveVehicles={(vehicles, summary) =>
              saveSection("vehicles", vehicles, summary || "Service vehicles saved and live.")
            }
          />
        )}

        {/* TOURISM CARDS */}
        {tab === "events-page" && (
          <EventsPageEditor
            content={mergeEventsPage(data.eventsPage as unknown as Record<string, unknown> | undefined)}
            faqs={data.faqs}
            vehicles={data.vehicles}
            goTo={(next) => {
              setTab(next);
              window.scrollTo({ top: 0 });
            }}
            onChangeVehicles={(vehicles) => setData({ ...data, vehicles })}
            onSaveVehicles={(vehicles, summary) => saveSection("vehicles", vehicles, summary || "Vehicles saved and live.")}
            onSaveContent={(next, summary) => saveSection("eventsPage", next, summary || "Wedding & Events page saved and live.")}
            onSaveFaqs={(faqs, summary) => saveSection("faqs", faqs, summary || "FAQs saved and live.")}
          />
        )}

        {tab === "rent-a-car-page" && (
          <RentCarPageEditor
            content={mergeRentCarPage(data.rentCarPage as unknown as Record<string, unknown> | undefined)}
            faqs={data.faqs}
            goTo={(next) => {
              setTab(next);
              window.scrollTo({ top: 0 });
            }}
            onSaveContent={(next, summary) => saveSection("rentCarPage", next, summary || "Rent a Car page saved and live.")}
            onSaveFaqs={(faqs, summary) => saveSection("faqs", faqs, summary || "FAQs saved and live.")}
          />
        )}

        {tab === "tourism" && (
          <TourismPageEditor
            content={mergeTourismPage(data.tourismPage as unknown as Record<string, unknown> | undefined)}
            vehicles={data.vehicles}
            faqs={data.faqs}
            goTo={(next) => {
              setTab(next);
              window.scrollTo({ top: 0 });
            }}
            onChangeVehicles={(vehicles) => setData({ ...data, vehicles })}
            onSaveVehicles={(vehicles, summary) => saveSection("vehicles", vehicles, summary || "Vehicles saved and live.")}
            onSaveContent={(next, summary) => saveSection("tourismPage", next, summary || "Tourism page saved and live.")}
            onSaveFaqs={(faqs, summary) => saveSection("faqs", faqs, summary || "FAQs saved and live.")}
            cardsPanel={
              <TourismCardsEditor
                embedded
                cards={data.tourismCards ?? []}
                onChange={(tourismCards) => setData({ ...data, tourismCards })}
                onSave={(tourismCards, summary) =>
                  saveSection("tourismCards", tourismCards, summary || "Tourism cards saved and live.")
                }
              />
            }
          />
        )}

        {/* DESTINATIONS / EXPLORE SRI LANKA */}
        {tab === "destinations" && (
          <DestinationsEditor
            destinations={data.siteContent?.published?.destinations ?? []}
            exploreHeading={data.siteContent?.published?.home?.exploreHeading ?? "Explore Sri Lanka"}
            exploreViewAllLabel={data.siteContent?.published?.home?.exploreViewAllLabel ?? "View All"}
            onSaveHeader={(cfg) =>
              saveSection("exploreSection", cfg, "Explore Sri Lanka heading saved and live.")
            }
            onChange={(destinations) =>
              setData({
                ...data,
                siteContent: data.siteContent
                  ? {
                      ...data.siteContent,
                      published: { ...data.siteContent.published, destinations },
                    }
                  : data.siteContent,
              })
            }
            onSave={(destinations, summary) =>
              saveSection("destinations", destinations, summary || "Destinations saved and live.")
            }
          />
        )}

        {/* ABOUT */}
        {tab === "about" && data.siteContent?.published?.aboutPage && (
          <AboutEditor
            about={data.siteContent.published.aboutPage}
            onSave={(about, summary) =>
              saveSection("aboutSection", about, summary || "About page saved and live.")
            }
          />
        )}

        {/* GALLERY */}
        {tab === "gallery" && (
          <GalleryEditor
            items={data.gallery}
            onChange={(gallery) => setData({ ...data, gallery })}
            onSave={(gallery, summary) => saveSection("gallery", gallery, summary || "Gallery saved and live.")}
          />
        )}

        {/* CUSTOMER DETAILS */}
        {tab === "customers" && (
          <CustomerDetailsPanel onCountChange={handleCustomerCountChange} />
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
                      <p className="text-xs text-ink-muted">
                        {formatServiceName(t.service)} · {t.rating} Stars{t.email ? ` · ${t.email}` : ""}
                      </p>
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
                    <button
                      type="button"
                      onClick={() => {
                        const updated = data.testimonials.filter((x) => x.id !== t.id);
                        saveSection("testimonials", updated, `Deleted review from ${t.customerName}.`);
                      }}
                      className="ml-auto rounded-full px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Delete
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
        </div>
      </main>
    </div>
  );
}
