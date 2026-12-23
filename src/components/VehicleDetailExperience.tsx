"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import styles from "./VehicleDetailExperience.module.css";

const CUTOUT_BY_SLUG: Record<string, string> = {
  "suzuki-wagon-r-01": "/images/vehicles/suzuki-wagon-r-01.png",
  "suzuki-wagon-r-02": "/images/vehicles/suzuki-wagon-r-02.png",
  "toyota-hiace": "/images/vehicles/toyota-hiace.png",
  "toyota-aqua": "/images/vehicles/toyota-aqua.png",
  "mercedes-benz-sedan": "/images/vehicles/mercedes-benz-sedan.png",
  "toyota-prado": "/images/vehicles/toyota-prado.png",
};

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

function getDisplayMeta(vehicle: Vehicle) {
  const preset = DISPLAY_META_BY_SLUG[vehicle.slug];
  if (preset) return preset;
  const firstWord = vehicle.name.split(" ")[0]?.toUpperCase() || "GA TOURS";
  return {
    manufacturer: firstWord,
    backdropWord: (vehicle.shortName || vehicle.name).toUpperCase(),
  };
}

function getCutoutSrc(vehicle: Vehicle): string {
  return CUTOUT_BY_SLUG[vehicle.slug] || vehicle.image;
}

export function VehicleDetailExperience({
  service,
  vehicle,
  relatedVehicles,
  whatsappUrl,
}: {
  service: ServiceSlug;
  vehicle: Vehicle;
  relatedVehicles: Vehicle[];
  whatsappUrl: string;
}) {
  const displayMeta = getDisplayMeta(vehicle);
  const cutoutSrc = getCutoutSrc(vehicle);
  const encodedId = encodeURIComponent(vehicle.id);

  const priceLine = vehicle.startingPrice
    ? vehicle.priceUnit
      ? `${vehicle.startingPrice} / ${vehicle.priceUnit}`
      : vehicle.startingPrice
    : "Custom Quotation";

  const specRows = [
    { label: "Passenger Capacity", value: vehicle.specs.capacity },
    { label: "Transmission", value: vehicle.specs.transmission },
    { label: "Fuel Type", value: vehicle.specs.fuelType },
    { label: "Exterior Color", value: vehicle.specs.color },
    { label: "Luggage", value: vehicle.specs.luggage },
    { label: "Air Conditioning", value: vehicle.specs.ac },
    { label: "Driver Option", value: vehicle.specs.driverOption },
    { label: "Model Year", value: vehicle.specs.year },
  ].filter((row) => Boolean(row.value));

  return (
    <div className={styles.pageRoot}>
      {/* 01. Cinematic single-vehicle hero */}
      <section className={styles.showroom} aria-label={vehicle.name}>
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <div className={styles.topNavRow}>
            <Link href={`/${service}`} className={styles.backLink}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to {formatServiceName(service)}</span>
            </Link>
          </div>

          <p className={styles.brandEyebrow}>
            <span>{displayMeta.manufacturer}</span>
          </p>

          <div className={styles.stageWrap}>
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1 className={styles.backdropTitle}>
                {displayMeta.backdropWord}
              </h1>
            </div>

            <div className={styles.vehicleStage}>
              <div className={styles.groundShadow} aria-hidden="true" />
              <div className={styles.vehicleLayer}>
                <img
                  src={cutoutSrc}
                  alt={vehicle.name}
                  className={styles.vehicleImg}
                  fetchPriority="high"
                  draggable={false}
                />
              </div>
            </div>
          </div>

          <div className={styles.showroomMeta}>
            <h2 className={styles.vehicleName}>{vehicle.name}</h2>
            <p className={styles.vehicleTagline}>{vehicle.tagline}</p>

            <div className={styles.quickSpecs}>
              <span>{vehicle.specs.capacity}</span>
              <span aria-hidden="true">/</span>
              <span>{vehicle.specs.transmission}</span>
              <span aria-hidden="true">/</span>
              <span>{vehicle.specs.fuelType}</span>
            </div>

            <p className={styles.priceLine}>{priceLine}</p>
          </div>

          <div className={styles.showroomActions}>
            {service === "rent-a-car" ? (
              <>
                <Link
                  href={`/rent-a-car?vehicle=${encodedId}#estimate-transport`}
                  className={styles.primaryBtn}
                >
                  <span>Estimate Transport</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href={`/rent-a-car?vehicle=${encodedId}#rent-reservation`}
                  className={styles.secondaryBtn}
                >
                  Reserve Vehicle
                </Link>
              </>
            ) : service === "tourism" ? (
              <Link
                href={`/tourism?vehicle=${encodedId}#plan-journey`}
                className={styles.primaryBtn}
              >
                <span>Plan Your Journey</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href={`/wedding-and-events?vehicle=${encodedId}#plan-special-day`}
                className={styles.primaryBtn}
              >
                <span>Request a Quote</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappLink}
            >
              WhatsApp Inquiry
            </a>
          </div>
        </div>
      </section>

      {/* 02. Vehicle information: Specifications, Features & About */}
      <section className={styles.infoSection} aria-label="Vehicle details">
        <div className={styles.container}>
          <div className={styles.infoGrid}>
            <div className={styles.infoBlock}>
              <h2 className={styles.blockHeading}>Specifications</h2>
              <dl className={styles.specList}>
                {specRows.map((row) => (
                  <div key={row.label} className={styles.specRow}>
                    <dt className={styles.specLabel}>{row.label}</dt>
                    <dd className={styles.specValue}>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className={styles.infoColumnRight}>
              {vehicle.features.length > 0 && (
                <div className={styles.infoBlock}>
                  <h2 className={styles.blockHeading}>Features</h2>
                  <ul className={styles.featureList}>
                    {vehicle.features.map((feature) => (
                      <li key={feature} className={styles.featureItem}>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {vehicle.description && (
                <div className={styles.infoBlock}>
                  <h2 className={styles.blockHeading}>About This Vehicle</h2>
                  <p className={styles.aboutText}>{vehicle.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 03. Related vehicles in the same service category */}
      {relatedVehicles.length > 0 && (
        <section
          className={styles.relatedSection}
          aria-labelledby="related-vehicles-heading"
        >
          <div className={styles.container}>
            <h2 id="related-vehicles-heading" className={styles.blockHeading}>
              More in {formatServiceName(service)}
            </h2>

            <div className={styles.relatedRail}>
              {relatedVehicles.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/${rel.service}/${rel.slug}`}
                  className={styles.relatedCard}
                >
                  <div className={styles.relatedImgWrap}>
                    <img
                      src={getCutoutSrc(rel)}
                      alt={rel.name}
                      className={styles.relatedImg}
                      loading="lazy"
                      draggable={false}
                    />
                  </div>
                  <div className={styles.relatedBody}>
                    <span className={styles.relatedName}>{rel.name}</span>
                    <span className={styles.relatedSpecs}>
                      {rel.specs.capacity} / {rel.specs.transmission} /{" "}
                      {rel.specs.fuelType}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
