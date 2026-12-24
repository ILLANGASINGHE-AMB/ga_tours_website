"use client";

import { useEffect, useRef, useState } from "react";
import type { WhyContent } from "@/types/cms";
import styles from "./WhyGaToursScroll.module.css";

export function WhyGaToursScroll({ content }: { content: WhyContent }) {
  const FEATURES = content.items.map((item, i) => ({ ...item, number: String(i + 1).padStart(2, "0") }));
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`${styles.track} ${visible ? styles.visible : ""}`}
      aria-labelledby="why-ga-tours-heading"
    >
      <div className={styles.stage}>
        <div className={styles.inner}>
          <h2 id="why-ga-tours-heading" className={styles.headline}>
            <span className={styles.why}>{content.headingAccent}</span>{" "}
            <span className={styles.brand}>{content.heading}</span>
          </h2>

          <div className={styles.gridsWrap}>
            <div className={styles.grid}>
              {FEATURES.slice(0, 3).map((feature, index) => (
                <article
                  key={feature.number}
                  className={styles.feature}
                  style={{ transitionDelay: `${140 + index * 90}ms` }}
                >
                  <span className={styles.number}>{feature.number}</span>
                  <h3 className={styles.title}>{feature.title}</h3>
                  <p className={styles.description}>{feature.description}</p>
                </article>
              ))}
            </div>

            <div className={styles.rowDivider} aria-hidden="true" />

            <div className={styles.grid}>
              {FEATURES.slice(3, 6).map((feature, index) => (
                <article
                  key={feature.number}
                  className={styles.feature}
                  style={{ transitionDelay: `${410 + index * 90}ms` }}
                >
                  <span className={styles.number}>{feature.number}</span>
                  <h3 className={styles.title}>{feature.title}</h3>
                  <p className={styles.description}>{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
