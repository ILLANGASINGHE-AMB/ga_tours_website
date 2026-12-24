"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, ChevronDown, Menu } from "lucide-react";
import type { NavContent } from "@/types/cms";
import { useSiteImage } from "@/components/SiteImagesProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import "./site-navigation.css";

const DEFAULT_SERVICES = [
  { label: "Rent a Car", href: "/rent-a-car" },
  { label: "Tourism", href: "/tourism" },
  { label: "Wedding & Events", href: "/wedding-and-events" },
];

const ROUTE_ALIASES: Record<string, string> = {
  "/about-us": "/about",
  "/contact-us": "/contact",
};

function normalizeHref(href: string) {
  return ROUTE_ALIASES[href] ?? href;
}

type MenuName = "services" | "navigation";

export function Header({ nav, services = DEFAULT_SERVICES, inquireLabel = "Inquire Now", solid = true, onHome }: {
  nav: NavContent;
  services?: { label: string; href: string }[];
  inquireLabel?: string;
  solid?: boolean;
  onHome?: () => void;
}) {
  const img = useSiteImage();
  const pathname = usePathname();
  const router = useRouter();
  const showBack = pathname !== "/";
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setMenu(null);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  function openMenu(name: MenuName, event: MouseEvent<HTMLButtonElement>) {
    menuTrigger.current = event.currentTarget;
    setMenu(menu === name ? null : name);
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, action?: () => void) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMenu(null);
    if (action) {
      event.preventDefault();
      action();
    }
  }

  function handleBack() {
    setMenu(null);
    if (typeof window !== "undefined") {
      let sameOriginReferrer = false;
      if (document.referrer) {
        try {
          sameOriginReferrer =
            new URL(document.referrer, window.location.origin).origin ===
            window.location.origin;
        } catch {
          sameOriginReferrer = false;
        }
      }
      if (window.history.length > 1 && (sameOriginReferrer || !document.referrer)) {
        router.back();
        return;
      }
    }
    router.push("/");
  }

  return (
    <header className={"ga-nav" + (solid ? " is-solid" : "") + (scrolled ? " is-scrolled" : "")} ref={header} onKeyDown={event => {
      if (event.key !== "Escape" || !menu) return;
      event.stopPropagation();
      setMenu(null);
      menuTrigger.current?.focus();
    }}>
      <div className="ga-nav-start">
        {showBack && (
          <button
            type="button"
            className="ga-nav-back"
            aria-label="Go back"
            title="Go back"
            onClick={handleBack}
          >
            <ArrowLeft />
          </button>
        )}
        <Link className="ga-wordmark" href="/" onClick={event => follow(event, onHome)}>
          <img
            src={img("headerLogo")}
            alt="GA Tours"
            width={512}
            height={194}
            className="ga-wordmark-logo"
          />
        </Link>
      </div>
      <nav className="ga-nav-centre" aria-label="Main navigation">
        {nav.main.map((item, index) => {
          if (item.dropdown) return <div className="ga-nav-services" key={index}>
            <button type="button" aria-expanded={menu === "services"} onClick={event => openMenu("services", event)}>
              {item.label} <ChevronDown />
            </button>
            {menu === "services" && <div className="ga-nav-menu">
              {services.map(({ label, href }) => <Link key={href} href={href} onClick={event => follow(event)}>{label}</Link>)}
            </div>}
          </div>;
          const href = normalizeHref(item.href);
          return <Link key={index} href={href} onClick={event => follow(event, href === "/" ? onHome : undefined)}>{item.label}</Link>;
        })}
      </nav>
      <div className="ga-nav-end">
        <LanguageSwitcher />
        <Link href="/contact" className="ga-nav-book" onClick={event => follow(event)}>{inquireLabel}</Link>
        <button
          type="button"
          className="ga-profile"
          aria-label="Navigation menu"
          aria-expanded={menu === "navigation"}
          onClick={event => openMenu("navigation", event)}
        >
          <Menu />
        </button>
        {menu === "navigation" && <div className="ga-nav-menu ga-nav-right">
          {nav.menu.map((item, index) => {
            const href = normalizeHref(item.href);
            return <Link key={index} href={href}
              onClick={event => follow(event, href === "/" ? onHome : undefined)}>{item.label}</Link>;
          })}
        </div>}
      </div>
    </header>
  );
}

