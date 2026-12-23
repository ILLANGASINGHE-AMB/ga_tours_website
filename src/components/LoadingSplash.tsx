"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./LoadingSplash.module.css";

import type { SplashConfig } from "@/types/cms";

const FADE_MS = 750;
const STORAGE_KEY = "ga_tours_home_splash_v12";

export function LoadingSplash({
  companyName,
  splash,
}: {
  companyName: string;
  splash: SplashConfig;
}) {
  const SLIDES = splash.slides;
  const DURATION_MS = splash.durationMs;
  const SLIDE_INTERVAL_MS = DURATION_MS / SLIDES.length;
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    // Only show once on initial visit to the homepage — never while browsing inner pages
    if (pathname !== "/" || !splash.enabled) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    try {
      if (sessionStorage.getItem(STORAGE_KEY)) return;
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      return;
    }

    // Preload destination photos so masked text swaps instantaneously
    SLIDES.forEach((slide) => {
      const img = new window.Image();
      img.src = slide.src;
    });

    setActive(true);
    setLeaving(false);
    setIndex(0);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const intervalId = window.setInterval(() => {
      setIndex((prev) => (prev + 1 < SLIDES.length ? prev + 1 : prev));
    }, SLIDE_INTERVAL_MS);

    const fadeTimer = window.setTimeout(() => {
      setLeaving(true);
      document.body.classList.add("ga-landing-reveal");
      document.body.style.overflow = prevOverflow;
    }, DURATION_MS);

    const hideTimer = window.setTimeout(() => {
      document.body.classList.remove("ga-landing-reveal");
      setActive(false);
    }, DURATION_MS + FADE_MS + 100);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [pathname, splash]);

  if (!active) return null;

  const current = SLIDES[index];
  const counter = `${String(index + 1).padStart(2, "0")} / ${String(SLIDES.length).padStart(2, "0")}`;

  const handleSkip = () => {
    setLeaving(true);
    document.body.classList.add("ga-landing-reveal");
    document.body.style.overflow = "";
    window.setTimeout(() => {
      document.body.classList.remove("ga-landing-reveal");
      setActive(false);
    }, FADE_MS + 100);
  };

  return (
    <div
      className={`${styles.overlay} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-label={`${splash.eyebrow} ${splash.wordmark} — ${companyName}`}
    >
      {/* Atmospheric blurred background synced to active destination */}
      <div className={styles.bgLayer} aria-hidden="true">
        {SLIDES.map((slide, i) => (
          <img
            key={slide.src}
            src={slide.src}
            alt=""
            className={`${styles.bgImage} ${i === index ? styles.bgActive : ""}`}
          />
        ))}
        <div className={styles.bgScrim} />
        <div className={styles.ambientRings} />
      </div>

      {/* Subtle Skip control */}
      <button type="button" onClick={handleSkip} className={styles.skipBtn}>
        Skip
      </button>

      {/* Center hero typography with destination photos clipped inside SRI LANKA */}
      <div className={styles.center}>
        <p className={styles.eyebrow}>{splash.eyebrow}</p>

        <h1 className={styles.wordmarkWrap} aria-label={splash.wordmark}>
          {/* Outer liquid-glass border drawn behind so internal font shapes can never appear */}
          <span className={styles.wordmarkStroke} aria-hidden="true">
            {splash.wordmark}
          </span>
          {/* Primary photo-clipped letters sitting cleanly on top */}
          <span
            className={styles.wordmark}
            style={{ backgroundImage: `url("${current.src}")` }}
          >
            {splash.wordmark}
          </span>
          {/* Subtle top-to-bottom liquid glass reflection & animated sheen */}
          <span className={styles.wordmarkGlass} aria-hidden="true">
            {splash.wordmark}
          </span>
          <span className={styles.wordmarkSheen} aria-hidden="true">
            {splash.wordmark}
          </span>
        </h1>

        <div className={styles.caption} aria-live="polite">
          <span className={styles.counter}>{counter}</span>
          <span className={styles.placeName}>{current.name}</span>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.region}>{current.region}</span>
        </div>
      </div>

      {/* Bottom tagline with small GA Tours logo + progress line */}
      <div className={styles.footer}>
        <div className={styles.progressTrack} aria-hidden="true">
          <div className={styles.progressFill} style={{ animationDuration: `${DURATION_MS}ms` }} />
        </div>
        <div className={styles.brandRow}>
          <span className={styles.logoBadge}>
            <img
              src={splash.logo}
              alt={`${companyName} logo`}
              className={styles.logoImg}
            />
          </span>
          <span className={styles.startText}>
            {splash.footerPrefix} <strong>{companyName}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
