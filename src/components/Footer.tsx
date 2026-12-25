"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import type { NavigationItem, ServiceContent, SiteSettings } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";
import { useSiteImage } from "@/components/SiteImagesProvider";
import styles from "./Footer.module.css";

const EXPLORE_LINKS = [
  { label: "Destinations", href: "/destinations" },
  { label: "Tourism", href: "/tourism" },
  { label: "Rent a Car", href: "/rent-a-car" },
  { label: "Weddings & Events", href: "/wedding-and-events" },
  { label: "Our Fleet", href: "/our-fleet" },
] as const;

const COMPANY_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Gallery", href: "/gallery" },
  { label: "Feedback", href: "/feedback" },
  { label: "Contact Us", href: "/contact" },
] as const;

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.022 10.125 11.927v-8.437H7.078v-3.49h3.047V9.41c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.931-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.095 24 18.099 24 12.073z"
      />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id="ga-ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="5%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#ga-ig-grad)" />
      <path
        fill="#FFFFFF"
        d="M12 6.865A5.135 5.135 0 1 0 17.135 12 5.135 5.135 0 0 0 12 6.865zm0 8.468A3.333 3.333 0 1 1 15.333 12 3.333 3.333 0 0 1 12 15.333zm6.538-8.671a1.2 1.2 0 1 1-1.2-1.2 1.2 1.2 0 0 1 1.2 1.2z"
      />
      <path
        fill="#FFFFFF"
        d="M16.98 3.2H7.02A3.82 3.82 0 0 0 3.2 7.02v9.96A3.82 3.82 0 0 0 7.02 20.8h9.96a3.82 3.82 0 0 0 3.82-3.82V7.02A3.82 3.82 0 0 0 16.98 3.2zm2.02 13.78a2.02 2.02 0 0 1-2.02 2.02H7.02A2.02 2.02 0 0 1 5 16.98V7.02A2.02 2.02 0 0 1 7.02 5h9.96A2.02 2.02 0 0 1 19 7.02v9.96z"
      />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#25F4EE"
        d="M15.96 2h-3.16v13.24a2.72 2.72 0 1 1-2.72-2.72c.28 0 .54.04.8.12V9.4a5.88 5.88 0 0 0-.8-.06 5.9 5.9 0 1 0 5.9 5.9V8.53a7.9 7.9 0 0 0 4.62 1.48V6.85a4.72 4.72 0 0 1-4.64-4.85z"
        transform="translate(-0.7 -0.5)"
      />
      <path
        fill="#FE2C55"
        d="M15.96 2h-3.16v13.24a2.72 2.72 0 1 1-2.72-2.72c.28 0 .54.04.8.12V9.4a5.88 5.88 0 0 0-.8-.06 5.9 5.9 0 1 0 5.9 5.9V8.53a7.9 7.9 0 0 0 4.62 1.48V6.85a4.72 4.72 0 0 1-4.64-4.85z"
        transform="translate(0.7 0.5)"
      />
      <path
        fill="#141414"
        d="M15.96 2h-3.16v13.24a2.72 2.72 0 1 1-2.72-2.72c.28 0 .54.04.8.12V9.4a5.88 5.88 0 0 0-.8-.06 5.9 5.9 0 1 0 5.9 5.9V8.53a7.9 7.9 0 0 0 4.62 1.48V6.85a4.72 4.72 0 0 1-4.64-4.85z"
      />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#25D366"
        d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.33.16 11.9c0 2.1.55 4.14 1.59 5.95L0 24l6.33-1.66a11.88 11.88 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42z"
      />
      <path
        fill="#FFFFFF"
        d="M17.37 14.5c-.29-.15-1.72-.85-1.99-.95-.27-.1-.46-.15-.66.15-.19.29-.75.95-.92 1.14-.17.2-.34.22-.63.07-.29-.15-1.24-.46-2.36-1.46-.87-.78-1.46-1.74-1.63-2.03-.17-.29-.02-.45.13-.6.13-.13.29-.34.44-.51.15-.17.19-.29.29-.49.1-.2.05-.37-.02-.51-.07-.15-.66-1.59-.9-2.17-.24-.57-.48-.5-.66-.51h-.56c-.2 0-.51.07-.78.37-.27.29-1.02 1-1.02 2.44s1.05 2.83 1.19 3.03c.15.2 2.06 3.14 4.99 4.4.7.3 1.24.48 1.66.62.7.22 1.33.19 1.83.12.56-.08 1.72-.7 1.96-1.38.24-.68.24-1.26.17-1.38-.07-.12-.27-.2-.56-.34z"
      />
    </svg>
  );
}

export function Footer({
  settings,
  adminHref,
}: {
  settings: SiteSettings;
  navItems?: NavigationItem[];
  services?: ServiceContent[];
  adminHref?: string;
}) {
  const img = useSiteImage();
  const logoRef = useRef<HTMLDivElement>(null);
  const [logoVisible, setLogoVisible] = useState(false);

  const waUrl = buildWhatsAppUrl(
    settings.whatsappDefault,
    `Hello ${settings.companyName}, I would like to inquire about your transport services.`,
  );

  useEffect(() => {
    const node = logoRef.current;
    if (!node) return;

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setLogoVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLogoVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const socialItems = [
    settings.facebookUrl
      ? { label: "Facebook", href: settings.facebookUrl, icon: <FacebookIcon /> }
      : null,
    settings.instagramUrl
      ? { label: "Instagram", href: settings.instagramUrl, icon: <InstagramIcon /> }
      : null,
    settings.tiktokUrl
      ? { label: "TikTok", href: settings.tiktokUrl, icon: <TikTokIcon /> }
      : null,
    { label: "WhatsApp", href: waUrl, icon: <WhatsAppIcon /> },
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        {/* 01. Closing statement */}
        <div className={styles.statementBand}>
          <div>
            <p className={styles.prompt}>Ready for your next journey?</p>
            <p className={styles.letsGo}>LET&apos;S GO.</p>
          </div>

          <div className={styles.ctaGroup}>
            <Link href="/contact" className={styles.ctaLink}>
              <span>Get in touch</span>
              <span className={styles.arrow} aria-hidden="true">
                ↗
              </span>
            </Link>
            <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className={styles.ctaPhone}>
              {settings.phone}
            </a>
          </div>
        </div>

        {/* 02. Three navigation columns */}
        <div className={styles.navBand}>
          <div className={styles.columns}>
            <nav aria-label="Explore GA Tours">
              <p className={styles.colHeading}>Explore</p>
              <ul className={styles.list}>
                {EXPLORE_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.navLink}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Company links">
              <p className={styles.colHeading}>Company</p>
              <ul className={styles.list}>
                {COMPANY_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.navLink}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div>
              <p className={styles.colHeading}>Contact</p>
              <ul className={styles.list}>
                <li>
                  <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className={styles.navLink}>
                    {settings.phone}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${settings.email}`} className={styles.navLink}>
                    {settings.email}
                  </a>
                </li>
                <li className={styles.contactText}>{settings.address}</li>
                <li className={styles.contactText}>{settings.businessHours}</li>
              </ul>
            </div>
          </div>
        </div>

        {/* 03. Official social media logos + official company logo */}
        <div className={styles.brandBand}>
          <div className={styles.socials} aria-label="Social media and messaging">
            {socialItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
                title={item.label}
                className={styles.socialIconLink}
              >
                {item.icon}
              </a>
            ))}
          </div>

          <div
            ref={logoRef}
            className={`${styles.logoWrap}${logoVisible ? ` ${styles.logoVisible}` : ""}`}
          >
            <Link href="/" aria-label={`${settings.companyName} home`} className={styles.logoLink}>
              <Image
                src={img("footerLogo")}
                alt={`${settings.companyName} official logo`}
                width={1774}
                height={887}
                sizes="(max-width: 600px) 220px, 360px"
                className={styles.logoImage}
              />
            </Link>
          </div>
        </div>

        {/* 04. Compact bottom utility bar */}
        <div className={styles.utilityBar}>
          <p className={styles.copyright}>
            <span>
              © {new Date().getFullYear()} {settings.companyName}. All rights reserved.
            </span>
            {adminHref && (
              <Link
                href={adminHref}
                className={styles.adminLink}
                aria-label="Admin login"
                title="Admin Panel"
              >
                <Lock size={13} strokeWidth={2} aria-hidden="true" />
              </Link>
            )}
          </p>

          <div className={styles.legal}>
            <Link href="/privacy-policy" className={styles.legalLink}>
              Privacy Policy
            </Link>
            <Link href="/terms" className={styles.legalLink}>
              Terms &amp; Conditions
            </Link>
          </div>

          <button type="button" onClick={handleBackToTop} className={styles.backToTop}>
            <span>Back to top</span>
            <span className={styles.backToTopArrow} aria-hidden="true">
              ↑
            </span>
          </button>
        </div>

        <div className={styles.creditRow}>
          <a
            href="https://www.kailabs.lk"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            Developed by KAI Labs
          </a>
        </div>
      </div>
    </footer>
  );
}
