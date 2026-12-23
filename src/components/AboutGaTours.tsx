"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./AboutGaTours.module.css";

export function AboutGaTours() {
  const sectionRef = useRef<HTMLElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const media = mediaRef.current;
    if (!section || !media) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (reducedMotion.matches || typeof IntersectionObserver === "undefined") {
      setRevealed(true);
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setRevealed(true);
            observer.disconnect();
          }
        },
        { threshold: 0.16 },
      );
      observer.observe(section);
      return () => observer.disconnect();
    }
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const media = mediaRef.current;
    if (!section || !media) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      if (reducedMotion.matches) {
        media.style.transform = "translate3d(0, 0, 0) scale(1.02)";
        return;
      }

      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const total = vh + rect.height;
      const progress = Math.min(1, Math.max(0, (vh - rect.top) / total));
      // Subtle vertical parallax (-28px to +28px) while oversized scale prevents edge gaps
      const offset = (progress - 0.5) * 56;
      media.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0) scale(1.09)`;
    };

    const schedule = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`${styles.section}${revealed ? ` ${styles.isRevealed}` : ""}`}
      aria-labelledby="about-ga-tours-heading"
    >
      <div className={styles.photoMask} aria-hidden="true">
        <div ref={mediaRef} className={styles.photoParallax}>
          <Image
            src="/images/tourism-highlands.jpg"
            alt="Lush emerald tea plantations stretching across the misty Sri Lankan highlands"
            fill
            sizes="100vw"
            quality={90}
            className={styles.photo}
          />
        </div>
        <div className={styles.cornerScrimTopLeft} />
        <div className={styles.cornerScrimBottomRight} />
      </div>

      <div className={styles.content}>
        <header className={styles.topLeft}>
          <p className={styles.eyebrow}>About GA Tours</p>
          <h2 id="about-ga-tours-heading" className={styles.headline}>
            <span className={styles.lineMask}>
              <span className={styles.lineOne}>We know</span>
            </span>
            <span className={styles.lineMask}>
              <span className={styles.lineTwo}>the way.</span>
            </span>
          </h2>
        </header>

        <div className={styles.bottomRight}>
          <p className={styles.statement}>More than getting you there.</p>
          <p className={styles.supporting}>
            From discovering Sri Lanka to everyday travel and life&apos;s special occasions, we
            make every journey feel personal.
          </p>
          <Link href="/about-us" className={styles.storyLink}>
            <span>Our Story</span>
            <span className={styles.linkLine} aria-hidden="true" />
            <span className={styles.linkArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
