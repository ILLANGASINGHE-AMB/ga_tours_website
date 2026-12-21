"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, MessageCircle, ShieldCheck } from "lucide-react";
import type { NavigationItem, SiteSettings } from "@/types/cms";
import { buildWhatsAppUrl, cn } from "@/lib/utils";

export function Header({
  settings,
  navItems,
}: {
  settings: SiteSettings;
  navItems: NavigationItem[];
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const headerLinks = navItems.filter((n) => n.location === "header" && n.visible);
  const waUrl = buildWhatsAppUrl(
    settings.whatsappDefault,
    `Hello ${settings.companyName}, I would like to inquire about a vehicle booking.`
  );

  return (
    <header className="sticky top-0 z-50 border-b border-border-soft/80 bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group" onClick={() => setOpen(false)}>
          <img
            src="/images/ga-tours-logo.png"
            alt={`${settings.companyName} logo`}
            className="h-11 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03] sm:h-12"
          />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {headerLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[13px] font-semibold transition",
                  active
                    ? "bg-surface-alt text-ink"
                    : "text-ink-muted hover:text-ink hover:bg-surface-alt/60"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft px-3.5 py-2 text-xs font-semibold text-ink-muted transition hover:border-ink hover:text-ink"
            title="Admin CMS Panel"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </Link>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-light"
          >
            <MessageCircle className="h-4 w-4 text-accent" />
            WhatsApp Us
          </a>
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 lg:hidden">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 text-xs font-semibold text-white"
            aria-label="WhatsApp Us"
          >
            <MessageCircle className="h-3.5 w-3.5 text-accent" />
            Book
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-soft bg-white text-ink"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="border-t border-border-soft bg-white px-4 pb-6 pt-3 lg:hidden">
          <nav className="flex flex-col gap-1">
            {headerLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "rounded-xl px-4 py-3 text-sm font-semibold transition",
                    active ? "bg-surface-alt text-ink" : "text-ink-muted hover:bg-surface"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 border-t border-border-soft pt-3">
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl border border-border-soft px-4 py-3 text-sm font-semibold text-ink"
              >
                <ShieldCheck className="h-4 w-4 text-accent-dark" />
                Admin Panel
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4 text-accent" />
                Chat on WhatsApp
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
