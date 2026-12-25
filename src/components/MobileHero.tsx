"use client";

import { useRef } from "react";
import type { HeroSlide } from "./CinematicLanding";
import { HeroStatsBar } from "./HeroStatsBar";
import type { HeroStatItem } from "@/lib/heroStats";
import styles from "./MobileHero.module.css";

export function MobileHero({
  slides,
  stats,
  active,
  onSelect,
}: {
  slides: readonly HeroSlide[];
  stats?: readonly HeroStatItem[];
  active: number;
  onSelect: (index: number) => void;
}) {
  const touchStartX = useRef<number | null>(null);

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
    <div
      className={styles.root}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <section
        className={styles.hero}
        aria-label="GA Tours services and fleet"
      >
        {/* Full-bleed 3:4 portrait photos matching the uploaded mobile assets */}
        {slides.map((slide, index) => {
          const isActive = index === active;
          return (
            <img
              key={slide.title}
              src={slide.mobileImage}
              alt={`${slide.mobileTitle} — GA Tours Car Rental & Tours Sri Lanka`}
              aria-hidden={!isActive}
              className={`${styles.photo} ${isActive ? styles.photoActive : ""}`}
              loading={index === 0 ? "eager" : "lazy"}
              decoding={index === 0 ? "sync" : "async"}
              fetchPriority={index === 0 ? "high" : "low"}
              draggable={false}
            />
          );
        })}

        <div className={styles.topScrim} aria-hidden="true" />
        <div className={styles.bottomScrim} aria-hidden="true" />

        {/* Keep all slide titles mounted so Google Translate translates every slide upfront */}
        {slides.map((slide, index) => {
          const isActive = index === active;
          const TitleTag = index === 0 ? "h1" : "p";
          return (
            <div
              key={`title-${index}`}
              className={`${styles.titleWrap} ${isActive ? styles.titleWrapActive : ""}`}
              aria-hidden={!isActive}
            >
              <TitleTag className={styles.title} aria-label={slide.title}>
                {slide.lines.map((line, i) => (
                  <span key={i} className={styles.titleLine}>
                    {line}
                    {i < slide.lines.length - 1 ? " " : ""}
                  </span>
                ))}
              </TitleTag>
            </div>
          );
        })}

        {/* Bottom caption & slide dots over stone driveway */}
        <div className={styles.bottomStack}>
          <div className={styles.caption}>
            <div className={styles.captionTop}>
              <div className={styles.captionTrack}>
                {slides.map((slide, index) => {
                  const isActive = index === active;
                  return (
                    <p
                      key={`sub-${index}`}
                      className={`${styles.subtitle} ${styles.captionItem} ${isActive ? styles.captionItemActive : ""}`}
                      aria-hidden={!isActive}
                    >
                      {slide.subtitle}
                    </p>
                  );
                })}
              </div>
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
            <div className={styles.captionTrack}>
              {slides.map((slide, index) => {
                const isActive = index === active;
                return (
                  <p
                    key={`desc-${index}`}
                    className={`${styles.description} ${styles.captionItem} ${isActive ? styles.captionItemActive : ""}`}
                    aria-hidden={!isActive}
                  >
                    {slide.description}
                  </p>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Clean 2x2 statistics block directly beneath the photo */}
      <div className={styles.statsStrip}>
        <HeroStatsBar items={stats} className={styles.statsGrid} />
      </div>
    </div>
  );
}
