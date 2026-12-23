import Link from "next/link";
import { ArrowLeft, CheckCircle2, Users, Settings2, Fuel, Briefcase, Snowflake, UserCheck, Calendar, Palette } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { BookingWizard } from "@/components/BookingWizard";
import { getPublicData } from "@/lib/store";
import { formatServiceName } from "@/lib/utils";
import type { ServiceSlug } from "@/types/cms";

export function VehicleDetailView({
  service,
  slug,
}: {
  service: ServiceSlug;
  slug: string;
}) {
  const data = getPublicData();
  const vehicle =
    data.vehicles.find((v) => v.service === service && v.slug === slug) ||
    data.vehicles.find((v) => v.slug === slug);

  if (!vehicle) {
    return (
      <PublicShell theme={service}>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-serif text-3xl font-semibold text-ink">Vehicle not found</h1>
          <p className="mt-3 text-sm text-ink-muted">This vehicle may be archived or unavailable.</p>
          <Link
            href="/our-fleet"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Fleet
          </Link>
        </div>
      </PublicShell>
    );
  }

  const specItems = [
    { icon: Users, label: "Capacity", value: vehicle.specs.capacity },
    { icon: Settings2, label: "Transmission", value: vehicle.specs.transmission },
    { icon: Fuel, label: "Fuel Type", value: vehicle.specs.fuelType },
    { icon: Briefcase, label: "Luggage", value: vehicle.specs.luggage },
    { icon: Snowflake, label: "Air Conditioning", value: vehicle.specs.ac },
    { icon: UserCheck, label: "Driver Option", value: vehicle.specs.driverOption },
    { icon: Calendar, label: "Model Year", value: vehicle.specs.year },
    { icon: Palette, label: "Exterior Color", value: vehicle.specs.color },
  ];

  const waNumber =
    service === "rent-a-car"
      ? data.settings.whatsappRentACar
      : service === "tourism"
        ? data.settings.whatsappTourism
        : data.settings.whatsappEvents;

  return (
    <PublicShell theme={service}>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <Link
          href={`/${service}`}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {formatServiceName(service)}
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 ga-hero-enter">
            <div className="overflow-hidden rounded-3xl border border-border-soft bg-surface-alt shadow-sm">
              <img
                src={vehicle.image}
                alt={vehicle.name}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            {vehicle.galleryImages.length > 1 && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {vehicle.galleryImages.map((img) => (
                  <img
                    key={img}
                    src={img}
                    alt={vehicle.name}
                    className="aspect-[4/3] w-full rounded-xl border border-border-soft object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 ga-hero-enter-delay">
            <span className="inline-block rounded-full bg-accent-soft px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-dark">
              {vehicle.categoryLabel}
            </span>
            <h1 className="mt-3 font-serif text-4xl font-semibold text-ink">
              {vehicle.name}
            </h1>
            <p className="mt-2 text-base font-medium text-forest">
              {vehicle.startingPrice || "Custom Quote"}{" "}
              {vehicle.priceUnit && (
                <span className="text-xs font-normal text-ink-muted">· {vehicle.priceUnit}</span>
              )}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              {vehicle.description}
            </p>

            <div className="mt-6 rounded-2xl border border-border-soft bg-white p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                Key Highlights
              </h2>
              <ul className="space-y-2.5 text-sm text-ink">
                {vehicle.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-forest" />
                    {feat}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {specItems.map((spec) => (
                <div
                  key={spec.label}
                  className="rounded-xl border border-border-soft bg-surface p-3"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    <spec.icon className="h-3.5 w-3.5 text-accent-dark" />
                    {spec.label}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-ink">{spec.value}</p>
                </div>
              ))}
            </div>

            <a
              href="#booking-form"
              className="mt-6 block w-full rounded-full bg-ink py-3.5 text-center text-sm font-semibold text-white transition hover:bg-forest"
            >
              {service === "wedding-and-events"
                ? "Request Quotation for This Vehicle"
                : "Book This Vehicle Now"}
            </a>
          </div>
        </div>
      </section>

      <section className="bg-surface-alt py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <BookingWizard
            service={vehicle.service}
            vehicles={data.vehicles}
            defaultVehicleId={vehicle.id}
            whatsappFallback={waNumber}
          />
        </div>
      </section>
    </PublicShell>
  );
}
