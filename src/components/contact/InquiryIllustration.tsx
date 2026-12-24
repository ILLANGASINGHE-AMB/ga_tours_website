"use client";

import { useEffect, useState } from "react";
import { ILLUSTRATION_META, type IllustrationKey } from "./inquiryConfig";
import { useSiteImage } from "@/components/SiteImagesProvider";
import styles from "./GuidedInquiry.module.css";

export function InquiryIllustration({
  activeKey,
  compact = false,
}: {
  activeKey: IllustrationKey;
  compact?: boolean;
}) {
  const img = useSiteImage();
  const [displayedKey, setDisplayedKey] = useState<IllustrationKey>(activeKey);
  const [loadedKeys, setLoadedKeys] = useState<IllustrationKey[]>([activeKey]);
  const meta = ILLUSTRATION_META[displayedKey];

  useEffect(() => {
    setDisplayedKey(activeKey);
    setLoadedKeys((prev) => (prev.includes(activeKey) ? prev : [...prev, activeKey]));
  }, [activeKey]);

  return (
    <div
      className={`${styles.illustrationWrap} ${compact ? styles.illustrationCompact : ""}`}
      aria-live="polite"
    >
      <div className={styles.pedestalGlow} aria-hidden="true" />
      <div className={styles.illustrationStage}>
        {loadedKeys.map((key) => {
          const item = ILLUSTRATION_META[key];
          const isActive = key === displayedKey;
          return (
            <img
              key={key}
              src={img(`contact-${key}`) || item.src}
              alt={isActive ? item.alt : ""}
              aria-hidden={!isActive}
              loading="lazy"
              decoding="async"
              className={`${styles.illustrationImg} ${
                isActive ? styles.illustrationActive : ""
              }`}
              draggable={false}
            />
          );
        })}
      </div>
      <div className={styles.contactShadow} aria-hidden="true" />
      <p key={displayedKey} className={styles.illustrationCaption}>
        {meta.caption}
      </p>
    </div>
  );
}
