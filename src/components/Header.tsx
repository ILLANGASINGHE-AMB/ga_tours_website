"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ChevronDown, Globe2, Menu, UserRound } from "lucide-react";
import type { NavigationItem } from "@/types/cms";
import "./site-navigation.css";

const services = [
  { label: "Rent a Car", href: "/rent-a-car" },
  { label: "Tourism", href: "/tourism" },
  { label: "Wedding & Events", href: "/wedding-and-events" },
];

type MenuName = "services" | "language" | "navigation";

export function Header({ navItems, solid = true, onHome, onDestinations, onBook }: {
  navItems: NavigationItem[];
  solid?: boolean;
  onHome?: () => void;
  onDestinations?: () => void;
  onBook?: () => void;
}) {
  const [menu, setMenu] = useState<MenuName | null>(null);
  const header = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const links = navItems.filter(item => item.location === "header" && item.visible);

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
    <header className={"ga-nav" + (solid ? " is-solid" : "")} ref={header} onKeyDown={event => {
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
        <span className="ga-nav-divider" />
        <div className="ga-nav-services">
          <button type="button" aria-expanded={menu === "services"} onClick={event => openMenu("services", event)}>
            Services <ChevronDown />
          </button>
          {menu === "services" && <div className="ga-nav-menu">
            {services.map(({ label, href }) => <Link key={href} href={href} onClick={event => follow(event)}>{label}</Link>)}
          </div>}
        </div>
      </div>
      <nav className="ga-nav-centre" aria-label="Main navigation">
        <Link href="/our-fleet" onClick={event => follow(event)}>Our Fleet</Link>
        <Link href="/#destinations" onClick={event => follow(event, onDestinations)}>Destinations</Link>
        <Link href="/contact-us" onClick={event => follow(event)}>Contact Us</Link>
      </nav>
      <div className="ga-nav-end">
        <Link href="/?book=journey" className="ga-nav-book" onClick={event => follow(event, onBook)}>Book a Journey</Link>
        <button type="button" className="ga-globe" aria-label="Language" aria-expanded={menu === "language"}
          onClick={event => openMenu("language", event)}><Globe2 /></button>
        <button type="button" className="ga-profile" aria-label="Navigation menu" aria-expanded={menu === "navigation"}
          onClick={event => openMenu("navigation", event)}><Menu /><span><UserRound /></span></button>
        {menu === "language" && <div className="ga-nav-menu ga-nav-right">English · Sri Lanka</div>}
        {menu === "navigation" && <div className="ga-nav-menu ga-nav-right">
          <Link href="/#destinations" onClick={event => follow(event, onDestinations)}>Destinations</Link>
          {links.map(item => <Link key={item.id} href={item.href}
            onClick={event => follow(event, item.href === "/" ? onHome : undefined)}>{item.label}</Link>)}
        </div>}
      </div>
    </header>
  );
}

