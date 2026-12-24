"use client";

import { useEffect, useState } from "react";
import styles from "./ServiceMarquee.module.css";

export function ServiceMarquee({ items }: { items: string[] }) {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const displayed = hydrated ? [...items, ...items] : items;

  return (
    <div
      className={styles.wrap}
      aria-label="GA Tours services and fleet highlights"
      data-no-reveal
    >
      <div className={styles.track}>
        {displayed.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className={styles.item}
            aria-hidden={idx >= items.length ? true : undefined}
          >
            <span className={styles.diamond} aria-hidden="true" />
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
