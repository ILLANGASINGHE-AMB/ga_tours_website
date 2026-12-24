"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import type { Testimonial } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import styles from "./FeedbackSlider.module.css";

const AUTO_INTERVAL_MS = 5000;

export function FeedbackSlider({
  items,
}: {
  items: Omit<Testimonial, "email">[];
}) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const count = items.length;

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const go = useCallback(
    (nextIdx: number, direction: "next" | "prev") => {
      if (count < 2) return;
      setDir(direction);
      setIndex((nextIdx + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (count < 2 || paused || !inView) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setDir("next");
      setIndex((prev) => (prev + 1) % count);
    }, AUTO_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [count, paused, inView]);

  if (count === 0) return null;

  const current = items[index] ?? items[0];

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      aria-label="Customer feedback"
      data-no-reveal
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className={styles.inner}>
        <div className={styles.head}>
          <div>
            <p className={styles.eyebrow}>Customer Reviews</p>
            <h2 className={styles.heading}>What Our Guests Say</h2>
          </div>
          <Link href="/feedback" className={styles.writeLink}>
            Share Your Feedback
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className={styles.cardWrap}>
          <article
            key={current.id}
            className={`${styles.card} ${dir === "next" ? styles.slideNext : styles.slidePrev}`}
            aria-live="polite"
          >
            <div className={styles.cardTop}>
              <div className={styles.stars} aria-label={`${current.rating} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < current.rating ? styles.starFilled : styles.starEmpty
                    }`}
                  />
                ))}
              </div>
              <span className={styles.badge}>
                {formatServiceName(current.service)}
              </span>
            </div>

            <div className={styles.quoteRow}>
              <Quote className={styles.quoteIcon} aria-hidden="true" />
              <p className={styles.message}>{current.message}</p>
            </div>

            <div className={styles.meta}>
              <div>
                <p className={styles.author}>{current.customerName}</p>
                <p className={styles.location}>{current.location}</p>
              </div>
              <span className={styles.counter}>
                {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </span>
            </div>
          </article>
        </div>

        {count > 1 && (
          <div className={styles.controls}>
            <button
              type="button"
              onClick={() => go(index - 1, "prev")}
              aria-label="Previous feedback"
              className={styles.arrowBtn}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className={styles.dots} role="tablist" aria-label="Select customer review">
              {items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === index}
                  aria-label={`Review ${idx + 1} by ${item.customerName}`}
                  onClick={() => go(idx, idx > index ? "next" : "prev")}
                  className={`${styles.dot} ${idx === index ? styles.dotActive : ""}`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => go(index + 1, "next")}
              aria-label="Next feedback"
              className={styles.arrowBtn}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
