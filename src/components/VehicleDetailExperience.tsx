"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import { getDisplayPrices } from "@/lib/pricing";
/** Editable wording for a vehicle page (keys shared by the Tourism and Rent a Car page content). */
export interface VehicleDetailLabels {
  vdBackLabel: string;
  vdCtaLabel: string;
  vdSecondaryCtaLabel?: string;
  vdWhatsappLabel: string;
  vdNoPriceLabel: string;
  vdDetailsAria: string;
  vdSpecsHeading: string;
  vdFeaturesHeading: string;
  vdAboutHeading: string;
  vdRelatedHeading: string;
  vdSpecCapacity: string;
  vdSpecTransmission: string;
  vdSpecFuel: string;
  vdSpecColor: string;
  vdSpecLuggage: string;
  vdSpecAc: string;
  vdSpecDriver: string;
  vdSpecYear: string;
}
import { useCutout } from "@/components/SiteImagesProvider";
import styles from "./VehicleDetailExperience.module.css";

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
  const firstWord = vehicle.name.split(" ")[0]?.toUpperCase() || "GA TOURS";
  return {
    manufacturer: (vehicle.manufacturer || DISPLAY_META_BY_SLUG[vehicle.slug]?.manufacturer || firstWord).toUpperCase(),
    backdropWord: (vehicle.backdropWord || DISPLAY_META_BY_SLUG[vehicle.slug]?.backdropWord || vehicle.shortName || vehicle.name).toUpperCase(),
  };
}

export function VehicleDetailExperience({
  service,
  vehicle,
  relatedVehicles,
  whatsappUrl,
  labels,
}: {
  service: ServiceSlug;
  vehicle: Vehicle;
  relatedVehicles: Vehicle[];
  whatsappUrl: string;
  /** Editable wording; only passed for tourism vehicles. Other services keep the built-in text. */
  labels?: VehicleDetailLabels;
}) {
  const displayMeta = getDisplayMeta(vehicle);
  const cutout = useCutout();
  const cutoutSrc = vehicle.cutoutImage || cutout(vehicle.slug, vehicle.image);
  const encodedId = encodeURIComponent(vehicle.id);

  const priceEntries = getDisplayPrices(vehicle);
  const priceLine =
    priceEntries.length === 0
      ? labels?.vdNoPriceLabel ?? "Custom Quotation"
      : priceEntries.length === 1
        ? `${priceEntries[0].label ? `${priceEntries[0].label}: ` : ""}${priceEntries[0].text}${
            vehicle.priceUnit ? ` / ${vehicle.priceUnit}` : ""
          }`
        : priceEntries.map((e) => `${e.label}: ${e.text}`).join(" · ");

  const specRows = [
    { label: labels?.vdSpecCapacity ?? "Passenger Capacity", value: vehicle.specs.capacity },
    { label: labels?.vdSpecTransmission ?? "Transmission", value: vehicle.specs.transmission },
    { label: labels?.vdSpecFuel ?? "Fuel Type", value: vehicle.specs.fuelType },
    { label: labels?.vdSpecColor ?? "Exterior Color", value: vehicle.specs.color },
    { label: labels?.vdSpecLuggage ?? "Luggage", value: vehicle.specs.luggage },
    { label: labels?.vdSpecAc ?? "Air Conditioning", value: vehicle.specs.ac },
    { label: labels?.vdSpecDriver ?? "Driver Option", value: vehicle.specs.driverOption },
    { label: labels?.vdSpecYear ?? "Model Year", value: vehicle.specs.year },
  ].filter((row) => Boolean(row.value));

  return (
    <div className={styles.pageRoot}>
      {/* 01. Cinematic single-vehicle hero */}
      <section className={styles.showroom} aria-label={vehicle.name}>
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <div className={styles.topNavRow}>
            <Link href={`/${service}`} className={styles.backLink}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{labels?.vdBackLabel ?? `Back to ${formatServiceName(service)}`}</span>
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
              {[vehicle.specs.capacity, vehicle.specs.transmission, vehicle.specs.fuelType]
                .map((x) => (x ?? "").trim())
                .filter(Boolean)
                .map((spec, i) => (
                  <span key={`${spec}-${i}`} className="contents">
                    {i > 0 && <span aria-hidden="true">/</span>}
                    <span>{spec}</span>
                  </span>
                ))}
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
                  <span>{labels?.vdCtaLabel ?? "Estimate Transport"}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href={`/rent-a-car?vehicle=${encodedId}#rent-reservation`}
                  className={styles.secondaryBtn}
                >
                  {labels?.vdSecondaryCtaLabel ?? "Reserve Vehicle"}
                </Link>
              </>
            ) : service === "tourism" ? (
              <Link
                href={`/tourism?vehicle=${encodedId}#plan-journey`}
                className={styles.primaryBtn}
              >
                <span>{labels?.vdCtaLabel ?? "Plan Your Journey"}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href={`/wedding-and-events?vehicle=${encodedId}#plan-special-day`}
                className={styles.primaryBtn}
              >
                <span>{labels?.vdCtaLabel ?? "Request a Quote"}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappLink}
            >
              {labels?.vdWhatsappLabel ?? "WhatsApp Inquiry"}
            </a>
          </div>
        </div>
      </section>

      {/* 02. Vehicle information: Specifications, Features & About */}
      <section className={styles.infoSection} aria-label={labels?.vdDetailsAria ?? "Vehicle details"}>
        <div className={styles.container}>
          <div className={styles.infoGrid}>
            <div className={styles.infoBlock}>
              <h2 className={styles.blockHeading}>{labels?.vdSpecsHeading ?? "Specifications"}</h2>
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
                  <h2 className={styles.blockHeading}>{labels?.vdFeaturesHeading ?? "Features"}</h2>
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
                  <h2 className={styles.blockHeading}>{labels?.vdAboutHeading ?? "About This Vehicle"}</h2>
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
              {labels?.vdRelatedHeading ?? `More in ${formatServiceName(service)}`}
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
                      src={rel.cutoutImage || cutout(rel.slug, rel.image)}
                      alt={rel.name}
                      className={styles.relatedImg}
                      loading="lazy"
                      draggable={false}
                    />
                  </div>
                  <div className={styles.relatedBody}>
                    <span className={styles.relatedName}>{rel.name}</span>
                    <span className={styles.relatedSpecs}>
                      {[rel.specs.capacity, rel.specs.transmission, rel.specs.fuelType]
                        .map((x) => (x ?? "").trim())
                        .filter(Boolean)
                        .join(" / ")}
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
