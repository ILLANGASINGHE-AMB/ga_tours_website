"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AboutPhoto } from "@/types/cms";
import styles from "./AboutPhotoStack.module.css";

const MAX_STACK = 5;

const DEPTH_STYLES = [
  styles.depth0,
  styles.depth1,
  styles.depth2,
  styles.depth3,
  styles.depth4,
];

export function AboutPhotoStack({ photos }: { photos: AboutPhoto[] }) {
  const stack = photos.filter((p) => p.url?.trim()).slice(0, MAX_STACK);
  const [active, setActive] = useState(0);
  const [exiting, setExiting] = useState<{ index: number; dir: "next" | "prev" } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (stack.length === 0) return null;

  const canCycle = stack.length > 1;

  function step(dir: "next" | "prev") {
    if (!canCycle || exiting) return;
    const outgoing = active;
    const next = dir === "next"
      ? (active + 1) % stack.length
      : (active - 1 + stack.length) % stack.length;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setActive(next);
      return;
    }

    setExiting({ index: outgoing, dir });
    setActive(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setExiting(null);
    }, 520);
  }

  function jumpTo(target: number) {
    if (!canCycle || exiting || target === active) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setActive(target);
      return;
    }
    const dir = target > active ? "next" : "prev";
    const outgoing = active;
    setExiting({ index: outgoing, dir });
    setActive(target);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setExiting(null);
    }, 520);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || !canCycle) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      step(delta < 0 ? "next" : "prev");
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!canCycle) return;
    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      step("next");
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step("prev");
    }
  }

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.stage} ${canCycle ? styles.stageInteractive : ""}`}
        role={canCycle ? "button" : undefined}
        tabIndex={canCycle ? 0 : undefined}
        aria-label={canCycle ? `About photo ${active + 1} of ${stack.length}. Click for next photo.` : undefined}
        onClick={() => canCycle && step("next")}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {stack.map((photo, idx) => {
          const depth = (idx - active + stack.length) % stack.length;
          const isExiting = exiting?.index === idx;
          const exitClass = isExiting
            ? exiting.dir === "next"
              ? styles.exitNext
              : styles.exitPrev
            : "";

          return (
            <div
              key={`${photo.url}-${idx}`}
              className={`${styles.card} ${DEPTH_STYLES[Math.min(depth, 4)]} ${exitClass}`}
              aria-hidden={depth !== 0}
            >
              <img
                src={photo.url}
                alt={photo.alt || `GA Tours photo ${idx + 1}`}
                className={styles.img}
                loading={idx === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
              />
            </div>
          );
        })}
      </div>

      {canCycle && (
        <div className={styles.controls}>
          <button
            type="button"
            onClick={() => step("prev")}
            disabled={Boolean(exiting)}
            aria-label="Previous photo"
            className={styles.navBtn}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className={styles.dotsWrap}>
            <div className={styles.dots} role="tablist" aria-label="Choose photo">
              {stack.map((photo, idx) => (
                <button
                  key={`${photo.url}-dot-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === active}
                  aria-label={`Show photo ${idx + 1}`}
                  onClick={() => jumpTo(idx)}
                  className={`${styles.dot} ${idx === active ? styles.dotActive : ""}`}
                />
              ))}
            </div>
            <span className={styles.counter}>
              {String(active + 1).padStart(2, "0")} / {String(stack.length).padStart(2, "0")} · Tap photo
            </span>
          </div>

          <button
            type="button"
            onClick={() => step("next")}
            disabled={Boolean(exiting)}
            aria-label="Next photo"
            className={styles.navBtn}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
