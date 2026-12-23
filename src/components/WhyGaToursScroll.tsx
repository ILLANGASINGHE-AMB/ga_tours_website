"use client";

import { useEffect, useRef } from "react";
import styles from "./WhyGaToursScroll.module.css";

interface WhyFeature {
  number: string;
  title: string;
  description: string;
}

const FEATURES: readonly WhyFeature[] = [
  {
    number: "01",
    title: "Exceptional Fleet",
    description: "Clean, comfortable and carefully maintained vehicles.",
  },
  {
    number: "02",
    title: "Reliable & Punctual",
    description: "Professional service that respects your time.",
  },
  {
    number: "03",
    title: "Flexible Arrangements",
    description: "Travel arrangements designed around your plans.",
  },
  {
    number: "04",
    title: "Transparent Pricing",
    description: "Clear quotations before your journey begins.",
  },
  {
    number: "05",
    title: "Premium Comfort",
    description: "Enjoy every moment of your journey.",
  },
  {
    number: "06",
    title: "Privacy & Security",
    description: "Responsible handling of your personal information.",
  },
];

const NAV_OFFSET = 74;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function WhyGaToursScroll() {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const featureRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const slot = slotRef.current;
    const headline = headlineRef.current;
    if (!track || !stage || !slot || !headline) return;

    let metrics = {
      startX: 0,
      travelEndX: 0,
      centerY: 0,
      endX: 0,
      endY: 0,
      endScale: 0.2,
      scrollDistance: 1,
    };

    const measure = () => {
      const stageRect = stage.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();

      const stageW = stageRect.width || window.innerWidth;
      const stageH = stageRect.height || window.innerHeight;
      const natWidth = headline.offsetWidth || stageW * 1.4;
      const natHeight = headline.offsetHeight || 160;

      // Start with the oversized red "WHY" visibly entering from the right side of the viewport
      const startX = stageW * 0.72;
      // Travel left until the complete oversized phrase has swept across the screen
      const endX = slotRect.left - stageRect.left;
      const travelEndX = Math.min(endX, stageW - natWidth - stageW * 0.05);

      // Vertically centered within the visible area below the fixed navbar
      const centerY = NAV_OFFSET + (stageH - NAV_OFFSET - natHeight) / 2;

      const targetFinalHeight = slotRect.height || 36;
      const endScale = clamp(targetFinalHeight / natHeight, 0.08, 0.55);
      const endY = slotRect.top - stageRect.top;

      const scrollDistance = Math.max(1, track.offsetHeight - stageH);

      metrics = {
        startX,
        travelEndX,
        centerY,
        endX,
        endY,
        endScale,
        scrollDistance,
      };
    };

    let rafId = 0;

    const applyProgress = () => {
      rafId = 0;

      const rect = track.getBoundingClientRect();
      const scrollDistance = Math.max(1, track.offsetHeight - stage.offsetHeight);
      const p = clamp(-rect.top / scrollDistance);

      let x = metrics.startX;
      let y = metrics.centerY;
      let scale = 1;

      if (p <= 0.6) {
        // 0-10%: enter from right; 10-60%: travel horizontally right to left at full scale(1)
        const travelT = clamp(p / 0.6);
        x = lerp(metrics.startX, metrics.travelEndX, travelT);
        y = metrics.centerY;
        scale = 1;
      } else if (p <= 0.8) {
        // 60-80%: smoothly shrink and glide into the upper-left section heading position
        const transformT = easeInOutCubic(clamp((p - 0.6) / 0.2));
        x = lerp(metrics.travelEndX, metrics.endX, transformT);
        y = lerp(metrics.centerY, metrics.endY, transformT);
        scale = lerp(1, metrics.endScale, transformT);
      } else {
        // 80-100%: settled in final upper-left heading position
        x = metrics.endX;
        y = metrics.endY;
        scale = metrics.endScale;
      }

      headline.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      headline.style.opacity = "1";

      // 80-95%: staggered reveal of the six borderless features (completely hidden before 80%)
      featureRefs.current.forEach((el, index) => {
        if (!el) return;
        const start = 0.8 + index * 0.013;
        const rawItem = clamp((p - start) / 0.085);
        const itemT = easeOutCubic(rawItem);
        el.style.opacity = itemT.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - itemT) * 24).toFixed(2)}px, 0)`;
      });

      if (dividerRef.current) {
        const divT = easeOutCubic(clamp((p - 0.84) / 0.09));
        dividerRef.current.style.opacity = divT.toFixed(3);
        dividerRef.current.style.transform = `scaleX(${divT.toFixed(4)})`;
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(applyProgress);
      }
    };

    const onResize = () => {
      measure();
      schedule();
    };

    measure();
    applyProgress();

    const initRaf = requestAnimationFrame(() => {
      measure();
      applyProgress();
    });

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(track);
    resizeObserver.observe(stage);
    resizeObserver.observe(slot);

    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    if (document.fonts) {
      document.fonts.ready.then(onResize);
    }

    return () => {
      cancelAnimationFrame(initRaf);
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <section
      ref={trackRef}
      className={styles.track}
      aria-labelledby="why-ga-tours-heading"
    >
      <div ref={stageRef} className={styles.stage}>
        <h2
          id="why-ga-tours-heading"
          ref={headlineRef}
          className={styles.headline}
        >
          <span className={styles.why}>WHY</span>{" "}
          <span className={styles.brand}>GA TOURS?</span>
        </h2>

        <div className={styles.inner}>
          <div ref={slotRef} className={styles.headingSlot} aria-hidden="true" />

          <div className={styles.grid}>
            {FEATURES.slice(0, 3).map((feature, index) => (
              <article
                key={feature.number}
                ref={(node) => {
                  featureRefs.current[index] = node;
                }}
                className={styles.feature}
              >
                <span className={styles.number}>{feature.number}</span>
                <h3 className={styles.title}>{feature.title}</h3>
                <p className={styles.description}>{feature.description}</p>
              </article>
            ))}
          </div>

          <div ref={dividerRef} className={styles.rowDivider} aria-hidden="true" />

          <div className={styles.grid}>
            {FEATURES.slice(3, 6).map((feature, index) => (
              <article
                key={feature.number}
                ref={(node) => {
                  featureRefs.current[index + 3] = node;
                }}
                className={styles.feature}
              >
                <span className={styles.number}>{feature.number}</span>
                <h3 className={styles.title}>{feature.title}</h3>
                <p className={styles.description}>{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
