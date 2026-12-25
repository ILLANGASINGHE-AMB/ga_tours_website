"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import { getDisplayPrices } from "@/lib/pricing";
import { useCutout } from "@/components/SiteImagesProvider";
import styles from "./FleetExplorer.module.css";

type FleetFilter = "all" | ServiceSlug;

const BASE_FILTERS: readonly { label: string; value: FleetFilter }[] = [
  { label: "All Vehicles", value: "all" },
  { label: "Rent a Car", value: "rent-a-car" },
  { label: "Tourism", value: "tourism" },
  { label: "Weddings & Events", value: "wedding-and-events" },
];

const DISPLAY_META_BY_SLUG: Record<
  string,
  { manufacturer: string; backdropWord: string }
> = {
  "suzuki-wagon-r-01": { manufacturer: "SUZUKI", backdropWord: "WAGON R" },
  "suzuki-wagon-r-02": { manufacturer: "SUZUKI", backdropWord: "WAGON R" },
  "toyota-hiace": { manufacturer: "TOYOTA", backdropWord: "HIACE" },
  "toyota-aqua": { manufacturer: "TOYOTA", backdropWord: "AQUA" },
  "mercedes-benz-sedan": {
    manufacturer: "MERCEDES-BENZ",
    backdropWord: "MERCEDES",
  },
  "toyota-prado": { manufacturer: "TOYOTA", backdropWord: "PRADO" },
};

function getVehicleDisplayMeta(vehicle: Vehicle) {
  const firstWord = vehicle.name.split(" ")[0]?.toUpperCase() || "GA TOURS";
  return {
    manufacturer: (vehicle.manufacturer || DISPLAY_META_BY_SLUG[vehicle.slug]?.manufacturer || firstWord).toUpperCase(),
    backdropWord: (vehicle.backdropWord || DISPLAY_META_BY_SLUG[vehicle.slug]?.backdropWord || vehicle.shortName || vehicle.name).toUpperCase(),
  };
}

function getVehicleAction(vehicle: Vehicle): { label: string; href: string } {
  const encodedId = encodeURIComponent(vehicle.id);
  switch (vehicle.service) {
    case "rent-a-car":
      return {
        label: "Reserve Vehicle",
        href: `/rent-a-car?vehicle=${encodedId}#estimate-transport`,
      };
    case "tourism":
      return {
        label: "Plan Your Journey",
        href: `/tourism?vehicle=${encodedId}#plan-journey`,
      };
    case "wedding-and-events":
      return {
        label: "Request a Quote",
        href: `/wedding-and-events?vehicle=${encodedId}#plan-special-day`,
      };
    default:
      return {
        label: "Explore Service",
        href: `/services/${vehicle.service}`,
      };
  }
}

export function FleetExplorer({ vehicles }: { vehicles: Vehicle[] }) {
  const FILTERS = useMemo(() => {
    const known = new Set<string>(BASE_FILTERS.map((f) => f.value));
    const extras: { label: string; value: FleetFilter }[] = [];
    for (const v of vehicles) {
      if (v.service && !known.has(v.service)) {
        known.add(v.service);
        extras.push({ label: formatServiceName(v.service), value: v.service });
      }
    }
    return [...BASE_FILTERS, ...extras];
  }, [vehicles]);
  const [filter, setFilter] = useState<FleetFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [hasSwitched, setHasSwitched] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "idle";

  const cutout = useCutout();
  const filtered = useMemo(() => {
    if (filter === "all") return vehicles;
    return vehicles.filter((v) => v.service === filter);
  }, [vehicles, filter]);

  // Preload transparent cutout images to avoid blinking during carousel switches.
  useEffect(() => {
    vehicles.forEach((v) => {
      const src = v.cutoutImage || cutout(v.slug, v.image);
      const img = new window.Image();
      img.decoding = "async";
      img.src = src;
    });
  }, [vehicles, cutout]);

  useEffect(() => {
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
      if (enterTimer.current) clearTimeout(enterTimer.current);
    };
  }, []);

  const safeIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;
  const activeVehicle = filtered[safeIndex];

  function clearTimers() {
    if (exitTimer.current) {
      clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
    if (enterTimer.current) {
      clearTimeout(enterTimer.current);
      enterTimer.current = null;
    }
  }

  function handleSelectFilter(nextFilter: FleetFilter) {
    if (nextFilter === filter) return;
    clearTimers();
    setPhase("idle");
    setHasSwitched(false);
    setActiveIndex(0);
    setFilter(nextFilter);
  }

  function switchVehicle(nextIndex: number, dir: "next" | "prev") {
    if (filtered.length < 2 || nextIndex === safeIndex || isTransitioning) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setHasSwitched(true);
    setSlideDir(dir);

    if (prefersReduced) {
      setActiveIndex(nextIndex);
      return;
    }

    setPhase("exiting");
    exitTimer.current = setTimeout(() => {
      setActiveIndex(nextIndex);
      setPhase("entering");
      enterTimer.current = setTimeout(() => {
        setPhase("idle");
      }, 320);
    }, 260);
  }

  function handlePrev() {
    if (filtered.length < 2) return;
    const prevIdx = (safeIndex - 1 + filtered.length) % filtered.length;
    switchVehicle(prevIdx, "prev");
  }

  function handleNext() {
    if (filtered.length < 2) return;
    const nextIdx = (safeIndex + 1) % filtered.length;
    switchVehicle(nextIdx, "next");
  }

  if (!activeVehicle) {
    return (
      <div className={styles.pageRoot}>
        <section className={styles.showroom}>
          <div className={`${styles.container} ${styles.emptyState}`}>
            <p className={styles.emptyTitle}>No vehicles available in this category</p>
            <button
              type="button"
              onClick={() => handleSelectFilter("all")}
              className={styles.secondaryBtn}
            >
              View All Vehicles
            </button>
          </div>
        </section>
      </div>
    );
  }

  const displayMeta = getVehicleDisplayMeta(activeVehicle);
  const activeCutout = activeVehicle.cutoutImage || cutout(activeVehicle.slug, activeVehicle.image);
  const action = getVehicleAction(activeVehicle);
  const detailHref = `/${activeVehicle.service}/${activeVehicle.slug}`;
  const priceEntries = getDisplayPrices(activeVehicle);
  const priceText =
    priceEntries.length === 0
      ? "Custom Quotation"
      : priceEntries.length === 1
        ? `${priceEntries[0].label ? `${priceEntries[0].label}: ` : ""}${priceEntries[0].text}${
            activeVehicle.priceUnit ? ` / ${activeVehicle.priceUnit}` : ""
          }`
        : priceEntries.map((e) => `${e.label}: ${e.text}`).join(" · ");

  return (
    <div className={styles.pageRoot}>
      <section className={styles.showroom} aria-label="GA Tours full vehicle fleet">
        <div className={`${styles.container} ${styles.showroomInner}`}>
          {/* Minimal category navigation */}
          <div className={styles.topBar}>
            <nav
              className={styles.filterNav}
              role="tablist"
              aria-label="Filter fleet by service category"
            >
              {FILTERS.map((item, idx) => {
                const isSelected = filter === item.value;
                return (
                  <span key={item.value} className={styles.filterGroup}>
                    {idx > 0 && (
                      <span className={styles.filterSlash} aria-hidden="true">
                        /
                      </span>
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleSelectFilter(item.value)}
                      className={`${styles.filterBtn} ${
                        isSelected ? styles.filterBtnActive : ""
                      }`}
                    >
                      {item.label}
                    </button>
                  </span>
                );
              })}
            </nav>

            <div className={styles.counterWrap} aria-live="polite">
              <span className={styles.counterActive}>
                {String(safeIndex + 1).padStart(2, "0")}
              </span>
              <span aria-hidden="true">/</span>
              <span>{String(filtered.length).padStart(2, "0")}</span>
            </div>
          </div>

          {/* Manufacturer name */}
          <p key={displayMeta.manufacturer} className={styles.brandEyebrow}>
            <span>{displayMeta.manufacturer}</span>
          </p>

          {/* Interactive single-vehicle carousel stage */}
          <div
            className={styles.stageWrap}
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (dx > 45) handlePrev();
              else if (dx < -45) handleNext();
            }}
          >
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1
                key={displayMeta.backdropWord}
                className={styles.backdropTitle}
              >
                {displayMeta.backdropWord}
              </h1>
            </div>

            {filtered.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                disabled={isTransitioning}
                aria-label="Previous vehicle"
                className={`${styles.navArrow} ${styles.navPrev}`}
              >
                <ChevronLeft size={22} />
              </button>
            )}

            <div className={styles.vehicleStage}>
              <div className={styles.groundShadow} aria-hidden="true" />
              <div
                key={`${activeVehicle.id}-${phase}`}
                className={`${styles.vehicleLayer} ${
                  !hasSwitched
                    ? styles.vehicleEntrance
                    : phase === "exiting"
                      ? slideDir === "next"
                        ? styles.slideOutToLeft
                        : styles.slideOutToRight
                      : phase === "entering"
                        ? slideDir === "next"
                          ? styles.slideInFromRight
                          : styles.slideInFromLeft
                        : ""
                }`}
              >
                <img
                  src={activeCutout}
                  alt={activeVehicle.name}
                  className={styles.vehicleImg}
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                />
              </div>
            </div>

            {filtered.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                disabled={isTransitioning}
                aria-label="Next vehicle"
                className={`${styles.navArrow} ${styles.navNext}`}
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>

          {/* Synchronized vehicle details */}
          <div className={styles.showroomMeta}>
            <div key={activeVehicle.id} className={styles.infoCrossfade}>
              <h2 className={styles.vehicleName}>{activeVehicle.name}</h2>
              <p className={styles.vehicleDesc}>{activeVehicle.tagline}</p>

              <div className={styles.quickSpecs}>
                <span>{activeVehicle.specs.capacity}</span>
                <span aria-hidden="true">/</span>
                <span>{activeVehicle.specs.transmission}</span>
                <span aria-hidden="true">/</span>
                <span>{activeVehicle.specs.fuelType}</span>
              </div>

              <p className={styles.priceLine}>{priceText}</p>
            </div>
          </div>

          {/* Vehicle-specific primary action + detail route */}
          <div className={styles.showroomActions}>
            <Link href={action.href} className={styles.primaryBtn}>
              <span>{action.label}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href={detailHref} className={styles.secondaryBtn}>
              Vehicle Details
            </Link>
          </div>
        </div>

        {/* Compact horizontal thumbnail selector */}
        <div className={styles.thumbSection}>
          <div
            className={styles.thumbRail}
            role="tablist"
            aria-label="Select vehicle from fleet"
          >
            {filtered.map((vehicle, idx) => {
              const isSelected = idx === safeIndex;
              const thumbSrc = vehicle.cutoutImage || cutout(vehicle.slug, vehicle.image);
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={isTransitioning}
                  onClick={() =>
                    switchVehicle(idx, idx > safeIndex ? "next" : "prev")
                  }
                  className={`${styles.thumbItem} ${
                    isSelected ? styles.thumbItemActive : ""
                  }`}
                >
                  <span className={styles.thumbImgWrap}>
                    <img
                      src={thumbSrc}
                      alt={`${vehicle.name} thumbnail`}
                      className={styles.thumbImg}
                      loading="lazy"
                      draggable={false}
                    />
                  </span>
                  <span className={styles.thumbLabel}>{vehicle.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
