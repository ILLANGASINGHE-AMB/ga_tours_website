"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HeroStatsBar } from "./HeroStatsBar";
import styles from "./MobileHero.module.css";

export function MobileHero() {
  return (
    <div className={styles.root}>
      {/* 1. Stationary single-image hero */}
      <section className={styles.hero} aria-label="GA Tours fleet">
        <img
          src="/images/home-hero/full-fleet.webp"
          alt="GA Tours premium vehicle fleet in Sri Lanka"
          className={styles.photo}
          fetchPriority="high"
          draggable={false}
        />

        <div className={styles.topScrim} aria-hidden="true" />
        <div className={styles.bottomScrim} aria-hidden="true" />

        <div className={styles.copy}>
          <h1 className={styles.title}>Our Premium Fleet</h1>
          <p className={styles.description}>
            Every journey covered. Experience Sri Lanka in comfort, style and
            confidence.
          </p>
          <Link href="/our-fleet" className={styles.cta}>
            <span>Explore Our Fleet</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 2. Warm ivory 2x2 statistics strip */}
      <div className={styles.statsStrip}>
        <HeroStatsBar className={styles.statsGrid} />
      </div>
    </div>
  );
}
