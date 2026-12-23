"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ChevronDown, Menu, UserRound } from "lucide-react";
import type { NavigationItem } from "@/types/cms";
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

export function Header({ navItems, services = DEFAULT_SERVICES, solid = true, onHome }: {
  navItems: NavigationItem[];
  services?: { label: string; href: string }[];
  solid?: boolean;
  onHome?: () => void;
}) {
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const links = navItems.filter(item => item.location === "header" && item.visible);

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

  return (
    <header className={"ga-nav" + (solid ? " is-solid" : "") + (scrolled ? " is-scrolled" : "")} ref={header} onKeyDown={event => {
      if (event.key !== "Escape" || !menu) return;
      event.stopPropagation();
      setMenu(null);
      menuTrigger.current?.focus();
    }}>
      <div className="ga-nav-start">
        <Link className="ga-wordmark" href="/" onClick={event => follow(event, onHome)}>
          <img
            src="/images/ga-tours-logo-header.png"
            alt="GA Tours"
            width={512}
            height={194}
            className="ga-wordmark-logo"
          />
        </Link>
      </div>
      <nav className="ga-nav-centre" aria-label="Main navigation">
        <Link href="/" onClick={event => follow(event, onHome)}>Home</Link>
        <div className="ga-nav-services">
          <button type="button" aria-expanded={menu === "services"} onClick={event => openMenu("services", event)}>
            Services <ChevronDown />
          </button>
          {menu === "services" && <div className="ga-nav-menu">
            {services.map(({ label, href }) => <Link key={href} href={href} onClick={event => follow(event)}>{label}</Link>)}
          </div>}
        </div>
        <Link href="/our-fleet" onClick={event => follow(event)}>Our Fleet</Link>
        <Link href="/destinations" onClick={event => follow(event)}>Destinations</Link>
        <Link href="/gallery" onClick={event => follow(event)}>Gallery</Link>
        <Link href="/about" onClick={event => follow(event)}>About</Link>
        <Link href="/contact" onClick={event => follow(event)}>Contact</Link>
      </nav>
      <div className="ga-nav-end">
        <Link href="/contact" className="ga-nav-book" onClick={event => follow(event)}>Inquire Now</Link>
        <button type="button" className="ga-profile" aria-label="Navigation menu" aria-expanded={menu === "navigation"}
          onClick={event => openMenu("navigation", event)}><Menu /><span><UserRound /></span></button>
        {menu === "navigation" && <div className="ga-nav-menu ga-nav-right">
          <Link href="/destinations" onClick={event => follow(event)}>Destinations</Link>
          {links.map(item => {
            const href = normalizeHref(item.href);
            return <Link key={item.id} href={href}
              onClick={event => follow(event, href === "/" ? onHome : undefined)}>{item.label}</Link>;
          })}
        </div>}
      </div>
    </header>
  );
}

