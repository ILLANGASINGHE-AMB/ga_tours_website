"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { HeroSlide } from "./CinematicLanding";
import { HeroStatsBar } from "./HeroStatsBar";
import styles from "./MobileHero.module.css";

export function MobileHero({
  slides,
  active,
  onSelect,
}: {
  slides: readonly HeroSlide[];
  active: number;
  onSelect: (index: number) => void;
}) {
  const touchStartX = useRef<number | null>(null);
  const current = slides[active] || slides[0];

  function handleTouchStart(e: React.TouchEvent<HTMLElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLElement>) {
    if (touchStartX.current === null || slides.length < 2) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== "number") return;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(deltaX) < 42) return;
    const next =
      deltaX < 0
        ? (active + 1) % slides.length
        : (active - 1 + slides.length) % slides.length;
    onSelect(next);
  }

  return (
    <div className={styles.root}>
      {/* 1. Synced mobile slideshow hero */}
      <section
        className={styles.hero}
        aria-label="GA Tours services and fleet"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {slides.map((slide, index) => {
          const isActive = index === active;
          return (
            <img
              key={slide.title}
              src={slide.image}
              alt={isActive ? slide.mobileTitle : ""}
              aria-hidden={!isActive}
              className={`${styles.photo} ${isActive ? styles.photoActive : ""}`}
              style={{ objectPosition: `50% ${slide.position}` }}
              fetchPriority={index === 0 ? "high" : "low"}
              draggable={false}
            />
          );
        })}

        <div className={styles.topScrim} aria-hidden="true" />
        <div className={styles.bottomScrim} aria-hidden="true" />

        <div className={styles.copy}>
          <div key={current.title} className={styles.copyInner}>
            <p className={styles.subtitle}>{current.subtitle}</p>
            <h1 className={styles.title}>{current.mobileTitle}</h1>
            <p className={styles.description}>{current.description}</p>
          </div>

          <div className={styles.actions}>
            <Link href={current.href} className={styles.cta}>
              <span>{current.ctaLabel}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>

            {slides.length > 1 && (
              <div
                className={styles.dots}
                role="tablist"
                aria-label="Hero slides"
              >
                {slides.map((slide, index) => {
                  const isActive = index === active;
                  return (
                    <button
                      key={slide.title}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show ${slide.mobileTitle}`}
                      className={`${styles.dot} ${isActive ? styles.dotActive : ""}`}
                      onClick={() => onSelect(index)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Warm ivory 2x2 statistics strip */}
      <div className={styles.statsStrip}>
        <HeroStatsBar className={styles.statsGrid} />
      </div>
    </div>
  );
}
