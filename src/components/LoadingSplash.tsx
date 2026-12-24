"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./LoadingSplash.module.css";
import type { SplashConfig } from "@/types/cms";
import {
  currentLanguage,
  loadGoogleTranslate,
  waitForSplashTranslation,
} from "@/lib/googleTranslate";

const FADE_MS = 750;
const TRANSLATE_MAX_WAIT_MS = 5000;

export function LoadingSplash({
  companyName,
  splash,
}: {
  companyName: string;
  splash: SplashConfig;
}) {
  const SLIDES = splash.slides;
  const DURATION_MS = splash.durationMs;
  const SLIDE_INTERVAL_MS = SLIDES.length > 0 ? DURATION_MS / SLIDES.length : DURATION_MS;
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [index, setIndex] = useState(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const timersRef = useRef<{
    interval?: number;
    fade?: number;
    hide?: number;
    skipHide?: number;
  }>({});
  const prevOverflowRef = useRef("");

  const clearAllTimers = () => {
    const t = timersRef.current;
    if (t.interval) window.clearInterval(t.interval);
    if (t.fade) window.clearTimeout(t.fade);
    if (t.hide) window.clearTimeout(t.hide);
    if (t.skipHide) window.clearTimeout(t.skipHide);
    timersRef.current = {};
  };

  // Run once per full page load / browser refresh / language change reload.
  // RootLayout stays mounted during client-side link clicks, so SPA navigation does not replay it.
  useEffect(() => {
    const clearBootMask = () => {
      document.documentElement.classList.remove("ga-splash-boot");
    };

    if (finishedRef.current) {
      clearBootMask();
      return;
    }

    const isAdmin =
      pathname?.startsWith("/admin") || Boolean(document.querySelector(".admin-root"));
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (isAdmin || !splash.enabled || SLIDES.length === 0 || prefersReduced) {
      finishedRef.current = true;
      clearBootMask();
      return;
    }

    // Preload destination photos asynchronously so masked text swaps instantaneously.
    SLIDES.forEach((slide) => {
      const img = new window.Image();
      img.decoding = "async";
      img.src = slide.src;
    });

    const lang = currentLanguage();
    const needsTranslation = lang !== "en";
    if (needsTranslation) {
      loadGoogleTranslate();
    }

    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("ga-splash-active");

    setActive(true);
    setLeaving(false);
    setIndex(0);
    setReady(!needsTranslation);

    return () => {
      clearAllTimers();
      document.body.classList.remove("ga-splash-active");
      document.body.style.overflow = prevOverflowRef.current;
    };
    // Intentionally run once on mount (full load / refresh / language reload only).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Remove the pre-hydration dark curtain on the next animation frame once the overlay is mounted.
  useEffect(() => {
    if (!active) return;
    const raf = window.requestAnimationFrame(() => {
      document.documentElement.classList.remove("ga-splash-boot");
    });
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  // When a translated language is active, wait until Google Translate translates the splash DOM
  // before revealing the typography and starting the progress countdown.
  useEffect(() => {
    if (!active || ready || !overlayRef.current) return;
    return waitForSplashTranslation(
      overlayRef.current,
      () => setReady(true),
      TRANSLATE_MAX_WAIT_MS,
    );
  }, [active, ready]);

  // Start slide progression and exit fade once the Loading Screen is ready in the active language.
  useEffect(() => {
    if (!active || !ready) return;

    clearAllTimers();

    timersRef.current.interval = window.setInterval(() => {
      setIndex((prev) => (prev + 1 < SLIDES.length ? prev + 1 : prev));
    }, SLIDE_INTERVAL_MS);

    timersRef.current.fade = window.setTimeout(() => {
      setLeaving(true);
      document.body.classList.remove("ga-splash-active");
      document.body.style.overflow = prevOverflowRef.current;
    }, DURATION_MS);

    timersRef.current.hide = window.setTimeout(() => {
      finishedRef.current = true;
      setActive(false);
    }, DURATION_MS + FADE_MS + 100);

    return () => {
      clearAllTimers();
    };
  }, [active, ready, DURATION_MS, SLIDE_INTERVAL_MS, SLIDES.length]);

  if (!active || SLIDES.length === 0) return null;

  const current = SLIDES[index] ?? SLIDES[0];
  const counter = `${String(index + 1).padStart(2, "0")} / ${String(SLIDES.length).padStart(2, "0")}`;

  const handleSkip = () => {
    if (leaving) return;
    clearAllTimers();
    setLeaving(true);
    document.body.classList.remove("ga-splash-active");
    document.body.style.overflow = prevOverflowRef.current;
    timersRef.current.skipHide = window.setTimeout(() => {
      finishedRef.current = true;
      setActive(false);
    }, FADE_MS + 100);
  };

  return (
    <div
      ref={overlayRef}
      className={`${styles.overlay} ${!ready ? styles.preparing : ""} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-label={`${splash.eyebrow} ${splash.wordmark} — ${companyName}`}
    >
      {/* Atmospheric blurred background synced to active destination */}
      <div className={styles.bgLayer} aria-hidden="true">
        {SLIDES.map((slide, i) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={`${slide.name}, ${slide.region} backdrop`}
            className={`${styles.bgImage} ${i === index ? styles.bgActive : ""}`}
          />
        ))}
        <div className={styles.bgScrim} />
        <div className={styles.ambientRings} />
      </div>

      {/* Subtle logo pulse shown only while waiting for Google Translate so the screen never looks frozen */}
      {!ready && (
        <div className={styles.preparingBadge} aria-hidden="true">
          <img src={splash.logo} alt={`${companyName} logo`} className={styles.preparingLogo} />
          <span className={styles.preparingBar} />
        </div>
      )}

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
          <span className={`${styles.counter} notranslate`} translate="no">
            {counter}
          </span>
          <span className={styles.slideCaptionTrack}>
            {SLIDES.map((slide, i) => (
              <span
                key={`${slide.name}-${i}`}
                className={`${styles.slideCaptionItem} ${i === index ? styles.slideCaptionActive : ""}`}
                aria-hidden={i !== index}
              >
                <span className={styles.placeName}>{slide.name}</span>
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.region}>{slide.region}</span>
              </span>
            ))}
          </span>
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
