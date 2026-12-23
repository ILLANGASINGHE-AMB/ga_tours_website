"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Fuel, Settings2, Users } from "lucide-react";
import type { Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import styles from "./FleetAccordion.module.css";

export function FleetAccordion({ vehicles }: { vehicles: Vehicle[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!vehicles.length) return null;

  return (
    <div className={styles.wrap} aria-label="Interactive fleet spotlight">
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Fleet Spotlight</p>
          <h2 className={styles.heading}>Explore Every Vehicle</h2>
        </div>
        <span className={styles.counter}>
          <strong>{String(activeIndex + 1).padStart(2, "0")}</strong> /{" "}
          {String(vehicles.length).padStart(2, "0")}
        </span>
      </div>

      <div className={styles.strips}>
        {vehicles.map((vehicle, index) => {
          const isActive = index === activeIndex;
          const num = String(index + 1).padStart(2, "0");
          const detailHref = `/${vehicle.service}/${vehicle.slug}`;

          return (
            <div
              key={vehicle.id}
              role="button"
              tabIndex={0}
              aria-expanded={isActive}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onClick={() => setActiveIndex(index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveIndex(index);
                }
              }}
              className={`${styles.strip} ${isActive ? styles.active : ""}`}
            >
              <img
                src={vehicle.image}
                alt={vehicle.name}
                className={styles.bgImg}
              />
              <div className={styles.scrim} />

              {/* Vertical spine label when collapsed */}
              <div className={styles.spine}>
                <span className={styles.spineNum}>{num}</span>
                <span className={styles.spineTitle}>{vehicle.shortName}</span>
              </div>

              {/* Expanded content */}
              <div className={styles.content}>
                <div className={styles.badges}>
                  <span className={styles.numBadge}>{num}</span>
                  <span className={styles.serviceBadge}>
                    {formatServiceName(vehicle.service)}
                  </span>
                </div>

                <h3 className={styles.title}>{vehicle.name}</h3>
                <p className={styles.tagline}>{vehicle.tagline}</p>

                <div className={styles.specs}>
                  <span>
                    <Users className="size-3.5" />
                    {vehicle.specs.capacity}
                  </span>
                  <span>
                    <Settings2 className="size-3.5" />
                    {vehicle.specs.transmission}
                  </span>
                  <span>
                    <Fuel className="size-3.5" />
                    {vehicle.specs.fuelType}
                  </span>
                </div>

                <div className={styles.actions}>
                  <Link
                    href={`${detailHref}#booking-form`}
                    onClick={(e) => e.stopPropagation()}
                    className={styles.primaryBtn}
                  >
                    {vehicle.service === "wedding-and-events"
                      ? "Request Quote"
                      : "Book Vehicle"}
                  </Link>
                  <Link
                    href={detailHref}
                    onClick={(e) => e.stopPropagation()}
                    className={styles.secondaryBtn}
                  >
                    Details
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
