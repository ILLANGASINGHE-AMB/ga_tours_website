"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  MessageCircle,
} from "lucide-react";
import type { Booking, FAQItem, Vehicle } from "@/types/cms";
import { buildBookingWhatsAppMessage, buildWhatsAppUrl } from "@/lib/utils";
import styles from "./Tourism.module.css";

interface HeroVehicleCopy {
  manufacturer: string;
  backdropWord: string;
  headline: string;
  description: string;
  cutout: string;
}

const HERO_COPY_BY_SLUG: Record<string, HeroVehicleCopy> = {
  "toyota-hiace": {
    manufacturer: "TOYOTA",
    backdropWord: "HIACE",
    headline: "Explore Sri Lanka Together",
    description:
      "Comfortable private transport for families, groups and island-wide adventures.",
    cutout: "/images/vehicles/toyota-hiace.png",
  },
  "toyota-aqua": {
    manufacturer: "TOYOTA",
    backdropWord: "AQUA",
    headline: "Discover Sri Lanka in Comfort",
    description:
      "Efficient and comfortable private transport for couples, small groups and airport transfers.",
    cutout: "/images/vehicles/toyota-aqua.png",
  },
};

const TOURISM_SERVICES = [
  {
    title: "Airport Transfers",
    tripType: "Airport Transfer",
    description:
      "Punctual meet-and-greet pickups and drop-offs at Bandaranaike International Airport (CMB), day or night.",
    image: "/images/toyota-aqua.jpg",
  },
  {
    title: "Hotel Transfers",
    tripType: "Hotel Transfer",
    description:
      "Direct, air-conditioned point-to-point transfers between Colombo, coastal resorts, and hill-country stays.",
    image: "/images/destinations/hero/galle-fort.webp",
  },
  {
    title: "Private Day Tours",
    tripType: "Private Day Tour",
    description:
      "Flexible single-day excursions tailored to your pace with an experienced local chauffeur.",
    image: "/images/destinations/destinations/kandy-temple.webp",
  },
  {
    title: "Family Trips",
    tripType: "Family Trip",
    description:
      "Generous cabin seating and luggage space for relaxed multi-generational travel across the island.",
    image: "/images/toyota-hiace.jpg",
  },
  {
    title: "Multi-Day Tours",
    tripType: "Multi-Day Tour",
    description:
      "Custom multi-stop itineraries connecting cultural heritage, misty tea estates, and golden beaches.",
    image: "/images/tourism-highlands.jpg",
  },
  {
    title: "Island-Wide Transport",
    tripType: "Island-Wide Transport",
    description:
      "Dedicated chauffeur-driven transport available across every province with transparent route quotations.",
    image: "/images/destinations/hero/sigiriya.webp",
  },
] as const;

const EXPLORE_DESTINATIONS = [
  {
    name: "Sigiriya",
    routeLabel: "Sigiriya & Cultural Triangle",
    description:
      "Climb the ancient rock fortress rising above terraced water gardens and emerald plains.",
    image: "/images/destinations/destinations/sigiriya.webp",
  },
  {
    name: "Ella",
    routeLabel: "Ella & Nine Arch Bridge",
    description:
      "Winding highland roads, emerald tea slopes, and iconic railway viaduct viewpoints.",
    image: "/images/destinations/destinations/nine-arch-bridge.webp",
  },
  {
    name: "Kandy",
    routeLabel: "Kandy & Temple of the Tooth",
    description:
      "Sri Lanka's sacred hill capital framed by Kandy Lake, botanical gardens, and royal heritage.",
    image: "/images/destinations/destinations/kandy-temple.webp",
  },
  {
    name: "Galle",
    routeLabel: "Galle Fort & Southern Coast",
    description:
      "Historic seafront ramparts, cobbled boutique lanes, and golden lighthouse sunsets.",
    image: "/images/destinations/destinations/galle-fort.webp",
  },
  {
    name: "Nuwara Eliya",
    routeLabel: "Nuwara Eliya Tea Country",
    description:
      "Cool highland air, sprawling tea estates, waterfalls, and tranquil lakeside drives.",
    image: "/images/destinations/destinations/nuwara-eliya.webp",
  },
  {
    name: "Mirissa",
    routeLabel: "Mirissa & South Coast Beaches",
    description:
      "Palm-fringed bays, warm coastal horizons, and relaxed southern seaside escapes.",
    image: "/images/destinations/destinations/mirissa-beach.webp",
  },
  {
    name: "Yala",
    routeLabel: "Yala National Park",
    description:
      "Wilderness lagoons, elephants, and guided wildlife safaris in southern Sri Lanka.",
    image: "/images/destinations/destinations/yala-national-park.webp",
  },
] as const;

const TRIP_TYPE_OPTIONS = [
  "Airport Transfer",
  "Hotel Transfer",
  "Private Day Tour",
  "Family Trip",
  "Multi-Day Tour",
  "Island-Wide Transport",
];

interface SubmittedResult {
  booking: Booking;
  whatsappNumber: string;
  pdfUrl: string;
}

export function TourismExperience({
  vehicles,
  faqs,
  whatsappFallback,
}: {
  vehicles: Vehicle[];
  faqs: FAQItem[];
  whatsappFallback: string;
}) {
  // Preload both vehicle cutouts
  useEffect(() => {
    vehicles.forEach((v) => {
      const src = HERO_COPY_BY_SLUG[v.slug]?.cutout || v.image;
      const img = new window.Image();
      img.src = src;
    });
  }, [vehicles]);

  // Sequential non-overlapping carousel state (matches Rent a Car)
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [hasSwitched, setHasSwitched] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "idle";

  // Destination rail ref
  const galleryRailRef = useRef<HTMLDivElement>(null);

  // Inquiry section & field refs for smart focus
  const inquirySectionRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const pickupRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const travelDateRef = useRef<HTMLInputElement>(null);

  // Tourism inquiry form state (preserves all existing fields & validation)
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || "");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [tripType, setTripType] = useState("Multi-Day Tour");
  const [passengerCount, setPassengerCount] = useState("4");
  const [pickupLocation, setPickupLocation] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  // FAQ state
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("vehicle");
    if (param) {
      const idx = vehicles.findIndex((v) => v.id === param || v.slug === param);
      if (idx >= 0) {
        setActiveIndex(idx);
        setVehicleId(vehicles[idx].id);
      }
    }
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
      if (enterTimer.current) clearTimeout(enterTimer.current);
    };
  }, [vehicles]);

  const activeVehicle = vehicles[activeIndex] || vehicles[0];
  const selectedInquiryVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || vehicles[0],
    [vehicles, vehicleId]
  );

  function getVehicleCopy(v: Vehicle): HeroVehicleCopy {
    return (
      HERO_COPY_BY_SLUG[v.slug] || {
        manufacturer: "TOYOTA",
        backdropWord: v.shortName.toUpperCase(),
        headline: v.name,
        description: v.tagline,
        cutout: v.image,
      }
    );
  }

  function switchVehicle(nextIndex: number, dir: "next" | "prev") {
    if (vehicles.length < 2 || nextIndex === activeIndex || isTransitioning) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setHasSwitched(true);
    setSlideDir(dir);

    if (prefersReduced) {
      setActiveIndex(nextIndex);
      setVehicleId(vehicles[nextIndex].id);
      return;
    }

    setPhase("exiting");
    exitTimer.current = setTimeout(() => {
      setActiveIndex(nextIndex);
      setVehicleId(vehicles[nextIndex].id);
      setPhase("entering");
      enterTimer.current = setTimeout(() => {
        setPhase("idle");
      }, 320);
    }, 280);
  }

  function handlePrev() {
    switchVehicle((activeIndex - 1 + vehicles.length) % vehicles.length, "prev");
  }

  function handleNext() {
    switchVehicle((activeIndex + 1) % vehicles.length, "next");
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) handleNext();
      else handlePrev();
    }
  }

  function handleShowroomKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    }
  }

  function focusFirstIncompleteField(overrideDestination?: string) {
    setTimeout(() => {
      const currentDest = overrideDestination ?? destination;
      if (!customerName.trim()) {
        nameRef.current?.focus({ preventScroll: true });
      } else if (!customerPhone.trim()) {
        phoneRef.current?.focus({ preventScroll: true });
      } else if (!pickupLocation.trim()) {
        pickupRef.current?.focus({ preventScroll: true });
      } else if (!currentDest.trim()) {
        destinationRef.current?.focus({ preventScroll: true });
      } else if (!pickupDate) {
        travelDateRef.current?.focus({ preventScroll: true });
      } else {
        nameRef.current?.focus({ preventScroll: true });
      }
    }, 450);
  }

  function handlePlanJourneyFromHero() {
    if (activeVehicle) {
      setVehicleId(activeVehicle.id);
    }
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function handleSelectService(nextTripType: string) {
    setTripType(nextTripType);
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function handleSelectDestination(routeLabel: string) {
    setDestination(routeLabel);
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField(routeLabel);
  }

  function scrollGallery(dir: "left" | "right") {
    const rail = galleryRailRef.current;
    if (!rail) return;
    rail.scrollBy({
      left: dir === "right" ? 360 : -360,
      behavior: "smooth",
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setError("Please enter your full name and phone or WhatsApp number.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("service", "tourism");
      fd.append("vehicleId", selectedInquiryVehicle?.id || "");
      fd.append("vehicleName", selectedInquiryVehicle?.name || "");
      fd.append("customerName", customerName.trim());
      fd.append("customerPhone", customerPhone.trim());
      fd.append("customerEmail", customerEmail.trim());
      fd.append("tripType", tripType);
      fd.append("passengerCount", passengerCount);
      fd.append("pickupLocation", pickupLocation.trim());
      fd.append("destination", destination.trim());
      fd.append("pickupDate", pickupDate);
      fd.append("returnDate", returnDate);
      fd.append("notes", notes.trim());

      const res = await fetch("/api/bookings", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as SubmittedResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit your travel quote request.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!activeVehicle) return null;
  const heroCopy = getVehicleCopy(activeVehicle);
  const inquiryCopy = getVehicleCopy(selectedInquiryVehicle);

  return (
    <div className={styles.pageRoot}>
      {/* ==================================================================
          01. PREMIUM TOURISM HERO SHOWCASE
          ================================================================== */}
      <section
        className={styles.showroom}
        aria-label="GA Tours Tourism Vehicle Showcase"
        tabIndex={0}
        onKeyDown={handleShowroomKeyDown}
      >
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <p className={styles.brandEyebrow}>
            <span>{heroCopy.manufacturer}</span>
          </p>

          <div
            className={styles.stageWrap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1 key={heroCopy.backdropWord} className={styles.backdropTitle}>
                {heroCopy.backdropWord}
              </h1>
            </div>

            {vehicles.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                disabled={isTransitioning}
                aria-label="Previous tourism vehicle"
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
                  src={heroCopy.cutout}
                  alt={activeVehicle.name}
                  className={styles.vehicleImg}
                  draggable={false}
                />
              </div>
            </div>

            {vehicles.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                disabled={isTransitioning}
                aria-label="Next tourism vehicle"
                className={`${styles.navArrow} ${styles.navNext}`}
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>

          <div className={styles.showroomMeta}>
            <div
              className={styles.vehicleSwitcher}
              role="tablist"
              aria-label="Choose tourism vehicle"
            >
              {vehicles.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  disabled={isTransitioning}
                  onClick={() =>
                    switchVehicle(idx, idx > activeIndex ? "next" : "prev")
                  }
                  className={`${styles.switcherPill} ${
                    idx === activeIndex ? styles.switcherPillActive : ""
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>

            <div key={activeVehicle.id} className={styles.infoCrossfade}>
              <h2 className={styles.heroHeadline}>{heroCopy.headline}</h2>
              <p className={styles.heroDesc}>{heroCopy.description}</p>
              <div className={styles.quickSpecs}>
                <span>{activeVehicle.specs.capacity}</span>
                <span aria-hidden="true">/</span>
                <span>{activeVehicle.specs.transmission}</span>
                <span aria-hidden="true">/</span>
                <span>{activeVehicle.specs.fuelType}</span>
                <span aria-hidden="true">/</span>
                <span>{activeVehicle.specs.driverOption}</span>
              </div>
            </div>
          </div>

          <div className={styles.showroomActions}>
            <button
              type="button"
              onClick={handlePlanJourneyFromHero}
              className={styles.primaryBtn}
            >
              Plan Your Journey
              <ArrowRight size={16} />
            </button>
          </div>

          <div className={styles.counterWrap} aria-live="polite">
            <span className={styles.counterActive}>
              {String(activeIndex + 1).padStart(2, "0")}
            </span>
            <span>/</span>
            <span>{String(vehicles.length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      {/* ==================================================================
          02. TOURISM SERVICES — YOUR JOURNEY, YOUR WAY
          ================================================================== */}
      <section
        className={styles.servicesSection}
        aria-labelledby="tourism-services-heading"
      >
        <div className={styles.container}>
          <h2 id="tourism-services-heading" className={styles.sectionDisplay}>
            Your Journey, Your Way
          </h2>

          <div className={styles.servicesGrid}>
            {TOURISM_SERVICES.map((svc) => (
              <button
                key={svc.title}
                type="button"
                onClick={() => handleSelectService(svc.tripType)}
                className={styles.serviceItem}
              >
                <div className={styles.servicePhotoWrap}>
                  <Image
                    src={svc.image}
                    alt={svc.title}
                    fill
                    sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className={styles.servicePhoto}
                  />
                </div>
                <div className={styles.serviceTitleRow}>
                  <h3 className={styles.serviceTitle}>{svc.title}</h3>
                  <ArrowRight size={16} className={styles.serviceArrow} />
                </div>
                <p className={styles.serviceDesc}>{svc.description}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================
          03. EXPLORE SRI LANKA — HORIZONTAL DESTINATION GALLERY
          ================================================================== */}
      <section
        className={styles.destinationsSection}
        aria-labelledby="explore-sri-lanka-heading"
      >
        <div className={styles.container}>
          <div className={styles.destinationsHeader}>
            <div>
              <h2
                id="explore-sri-lanka-heading"
                className={styles.sectionDisplay}
              >
                Where Would You Like to Go?
              </h2>
            </div>
            <div className={styles.galleryControls}>
              <button
                type="button"
                onClick={() => scrollGallery("left")}
                aria-label="Scroll destinations left"
                className={styles.galleryArrowBtn}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollGallery("right")}
                aria-label="Scroll destinations right"
                className={styles.galleryArrowBtn}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>

        <div ref={galleryRailRef} className={styles.galleryRail}>
          {EXPLORE_DESTINATIONS.map((dest) => (
            <article key={dest.name} className={styles.destCard}>
              <div className={styles.destImageWrap}>
                <Image
                  src={dest.image}
                  alt={dest.name}
                  fill
                  sizes="(max-width: 767px) 82vw, 350px"
                  className={styles.destImage}
                />
              </div>
              <div className={styles.destBody}>
                <div>
                  <h3 className={styles.destName}>{dest.name}</h3>
                  <p className={styles.destDesc}>{dest.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectDestination(dest.routeLabel)}
                  className={styles.destAction}
                >
                  Plan a journey here
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ==================================================================
          04. PLAN YOUR PRIVATE JOURNEY
          ================================================================== */}
      <section
        id="plan-journey"
        ref={inquirySectionRef}
        className={styles.inquirySection}
        aria-labelledby="plan-journey-heading"
      >
        <div className={styles.container}>
          <h2 id="plan-journey-heading" className={styles.sectionDisplay}>
            Plan Your Private Journey
          </h2>

          {result ? (
            <div className={styles.inquiryCard}>
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    Reference {result.booking.reference}
                  </h3>
                </div>
                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    src={inquiryCopy.cutout}
                    alt={selectedInquiryVehicle.name}
                    fill
                    sizes="(max-width: 1024px) 90vw, 440px"
                    className={styles.inquiryPhoto}
                  />
                </div>
                <div className={styles.quoteNotice}>
                  Your itinerary inquiry is saved with GA Tours. Continue on
                  WhatsApp or download your PDF summary below.
                </div>
              </div>

              <div className={styles.inquiryRight}>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                  Your private journey request is ready
                </h3>
                <p className="text-sm leading-relaxed text-neutral-600">
                  Press below to open WhatsApp with your prefilled route details so
                  our team can reply promptly with your custom quotation.
                </p>

                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href={buildWhatsAppUrl(
                      result.whatsappNumber || whatsappFallback,
                      buildBookingWhatsAppMessage(result.booking)
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Continue on WhatsApp
                  </a>
                  <a
                    href={result.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.secondaryBtn}
                  >
                    <Download className="h-4 w-4" />
                    Download PDF Summary
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className={styles.inquiryCard} noValidate>
              {/* Left: Selected vehicle visual & specs */}
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    {selectedInquiryVehicle.name}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600">
                    {selectedInquiryVehicle.specs.capacity} /{" "}
                    {selectedInquiryVehicle.specs.transmission} /{" "}
                    {selectedInquiryVehicle.specs.fuelType}
                  </p>
                </div>

                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    key={selectedInquiryVehicle.id}
                    src={inquiryCopy.cutout}
                    alt={selectedInquiryVehicle.name}
                    fill
                    sizes="(max-width: 1024px) 90vw, 440px"
                    className={styles.inquiryPhoto}
                  />
                </div>

                <div className={styles.quoteNotice}>
                  <strong>Custom Quotation:</strong> Because routes, distances,
                  and sightseeing stops vary across Sri Lanka, every tourism
                  journey is quoted transparently based on your exact itinerary.
                </div>
              </div>

              {/* Right: Clean spacious inquiry form */}
              <div className={styles.inquiryRight}>
                <div>
                  <span className={styles.fieldLabel}>Preferred Vehicle</span>
                  <div className={styles.vehicleSelectGrid}>
                    {vehicles.map((v) => {
                      const active = v.id === selectedInquiryVehicle.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setVehicleId(v.id);
                            const idx = vehicles.findIndex((item) => item.id === v.id);
                            if (idx >= 0 && !isTransitioning) setActiveIndex(idx);
                          }}
                          className={`${styles.vehicleOption} ${
                            active ? styles.vehicleOptionActive : ""
                          }`}
                        >
                          <strong className="block text-xs font-bold text-neutral-900">
                            {v.name}
                          </strong>
                          <span className="block text-[11px] text-neutral-500">
                            {v.specs.capacity} / {v.specs.driverOption}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div>
                    <label htmlFor="tour-name" className={styles.fieldLabel}>
                      Full Name *
                    </label>
                    <input
                      ref={nameRef}
                      id="tour-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your full name"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-phone" className={styles.fieldLabel}>
                      Phone / WhatsApp *
                    </label>
                    <input
                      ref={phoneRef}
                      id="tour-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+94 7X XXX XXXX"
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="tour-email" className={styles.fieldLabel}>
                      Email
                    </label>
                    <input
                      id="tour-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-type" className={styles.fieldLabel}>
                      Trip Type
                    </label>
                    <select
                      id="tour-type"
                      value={tripType}
                      onChange={(e) => setTripType(e.target.value)}
                      className={styles.input}
                    >
                      {TRIP_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tour-pax" className={styles.fieldLabel}>
                      Passenger Count
                    </label>
                    <input
                      id="tour-pax"
                      type="text"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(e.target.value)}
                      placeholder="e.g. 4 adults, 2 children"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-pickup" className={styles.fieldLabel}>
                      Pickup Location
                    </label>
                    <input
                      ref={pickupRef}
                      id="tour-pickup"
                      type="text"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder="CMB Airport, Colombo, hotel..."
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="tour-dest" className={styles.fieldLabel}>
                      Destination / Route
                    </label>
                    <input
                      ref={destinationRef}
                      id="tour-dest"
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="e.g. Sigiriya → Kandy → Ella → Galle"
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="tour-date" className={styles.fieldLabel}>
                      Travel Date
                    </label>
                    <input
                      ref={travelDateRef}
                      id="tour-date"
                      type="date"
                      value={pickupDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-return" className={styles.fieldLabel}>
                      Return Date
                    </label>
                    <input
                      id="tour-return"
                      type="date"
                      value={returnDate}
                      min={pickupDate || new Date().toISOString().split("T")[0]}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="tour-notes" className={styles.fieldLabel}>
                      Special Requirements
                    </label>
                    <textarea
                      id="tour-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Flight number, luggage notes, child seat, preferred stops..."
                      className={`${styles.input} ${styles.textarea}`}
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`${styles.primaryBtn} w-full`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Request...
                    </>
                  ) : (
                    <>
                      Request a Travel Quote
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* ==================================================================
          05. FREQUENTLY ASKED QUESTIONS
          ================================================================== */}
      <section className={styles.faqSection} aria-labelledby="tourism-faq-heading">
        <div className={styles.container} style={{ maxWidth: 920 }}>
          <h2 id="tourism-faq-heading" className={styles.sectionDisplay}>
            Frequently Asked Questions
          </h2>

          <div className={styles.faqList}>
            {faqs.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className={`${styles.faqItem} ${isOpen ? styles.faqOpen : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className={styles.faqTrigger}
                  >
                    <span className={styles.faqQuestion}>{item.question}</span>
                    <ChevronDown size={18} className={styles.faqChevron} />
                  </button>
                  <div className={styles.faqPanel}>
                    <div className={styles.faqPanelInner}>
                      <p className={styles.faqAnswer}>{item.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
