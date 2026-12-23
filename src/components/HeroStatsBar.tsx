"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { HERO_STATS, type HeroStatItem } from "@/lib/heroStats";

const DURATION_MS = 1500;

function formatStatValue(item: HeroStatItem, value: number): string {
  const decimals = item.decimals ?? 0;
  const formatted = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: Boolean(item.useGrouping),
  });
  return `${formatted}${item.suffix ?? ""}`;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function HeroStatsBar({
  items = HERO_STATS,
  className,
}: {
  items?: readonly HeroStatItem[];
  className?: string;
}) {
  const containerRef = useRef<HTMLElement>(null);
  const startedRef = useRef(false);
  const [visible, setVisible] = useState(false);
  const [values, setValues] = useState<number[]>(() => items.map(() => 0));

  useEffect(() => {
    const node = containerRef.current;
    if (!node || startedRef.current) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;

    const runAnimation = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      setVisible(true);

      if (reducedMotion) {
        setValues(items.map((item) => item.target));
        return;
      }

      const startTime = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / DURATION_MS);
        const eased = easeOutCubic(progress);
        setValues(items.map((item) => item.target * eased));

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setValues(items.map((item) => item.target));
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === "undefined") {
      runAnimation();
      return () => cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          runAnimation();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [items]);

  return (
    <section
      ref={containerRef}
      className={`ga-stats-bar${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
      aria-label="GA Tours highlights and achievements"
    >
      {items.map((item, index) => (
        <div
          key={item.id}
          className="ga-stat-item"
          style={{ "--stat-i": index } as CSSProperties}
        >
          <span className="ga-stat-value font-bold">
            {formatStatValue(item, values[index] ?? 0)}
          </span>
          <span className="ga-stat-caption">{item.caption}</span>
        </div>
      ))}
    </section>
  );
}
