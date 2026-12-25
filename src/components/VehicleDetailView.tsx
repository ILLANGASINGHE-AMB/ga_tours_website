import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicShell, type PageTheme } from "@/components/PublicShell";
import { VehicleDetailExperience } from "@/components/VehicleDetailExperience";
import { getPublicData } from "@/lib/store";
import { buildWhatsAppUrl } from "@/lib/utils";
import type { ServiceSlug } from "@/types/cms";
import { mergeTourismPage } from "@/lib/tourismPage";
import { mergeRentCarPage } from "@/lib/rentCarPage";
import { mergeEventsPage } from "@/lib/eventsPage";
import {
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbNode,
  buildVehiclePriceOffer,
  serializeJsonLd,
} from "@/lib/seo";

export async function VehicleDetailView({
  service,
  slug,
}: {
  service: ServiceSlug;
  slug: string;
}) {
  const data = await getPublicData();
  const vehicle =
    data.vehicles.find((v) => v.service === service && v.slug === slug) ||
    data.vehicles.find((v) => v.slug === slug);

  // Editable wording (Admin -> Tourism Page / Rent a Car Page -> Vehicle Page); other services keep built-in text.
  const labels =
    service === "tourism"
      ? mergeTourismPage(data.tourismPage as unknown as Record<string, unknown>)
      : service === "rent-a-car"
        ? mergeRentCarPage(data.rentCarPage as unknown as Record<string, unknown>)
        : service === "wedding-and-events"
          ? mergeEventsPage(data.eventsPage as unknown as Record<string, unknown>)
          : undefined;
  const notFound = labels as
    | { vdNotFoundTitle?: string; vdNotFoundText?: string; vdNotFoundButton?: string; vdWhatsappMessage?: string }
    | undefined;

  const pageTheme: PageTheme =
    service === "rent-a-car" || service === "tourism" || service === "wedding-and-events"
      ? service
      : "our-fleet";

  if (!vehicle) {
    return (
      <PublicShell theme={pageTheme}>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            {notFound?.vdNotFoundTitle ?? "Vehicle not found"}
          </h1>
          <p className="mt-3 text-sm text-ink-muted">
            {notFound?.vdNotFoundText ?? "This vehicle may be archived or unavailable."}
          </p>
          <Link
            href="/our-fleet"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {notFound?.vdNotFoundButton ?? "Back to Fleet"}
          </Link>
        </div>
      </PublicShell>
    );
  }

  const relatedVehicles = data.vehicles.filter(
    (v) => v.service === vehicle.service && v.id !== vehicle.id && !v.archived
  );

  const waNumber =
    (service === "rent-a-car"
      ? data.settings.whatsappRentACar
      : service === "tourism"
        ? data.settings.whatsappTourism
        : data.settings.whatsappEvents) || data.settings.whatsappDefault;

  const whatsappUrl = buildWhatsAppUrl(
    waNumber,
    (notFound?.vdWhatsappMessage ?? "Hello {company}, I would like to inquire about the {vehicle}.")
      .replaceAll("{company}", data.settings.companyName)
      .replaceAll("{vehicle}", vehicle.name)
  );

  const serviceTitle =
    service === "rent-a-car"
      ? "Rent a Car"
      : service === "tourism"
        ? "Tourism"
        : "Weddings & Events";

  const vehicleUrl = absoluteUrl(`/${vehicle.service}/${vehicle.slug}`);
  const offer = buildVehiclePriceOffer(
    vehicle.startingPrice,
    vehicleUrl,
    `${SITE_URL}/#business`
  );
  const year = vehicle.specs.year?.trim();
  const hasFourDigitYear = Boolean(year && /^\d{4}$/.test(year));
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: serviceTitle, path: `/${service}` },
        { name: vehicle.name, path: `/${vehicle.service}/${vehicle.slug}` },
      ]),
      {
        "@type": "Vehicle",
        name: vehicle.name,
        description: vehicle.description || vehicle.tagline,
        url: vehicleUrl,
        ...(vehicle.image ? { image: absoluteUrl(vehicle.image) } : {}),
        ...(vehicle.manufacturer
          ? { brand: { "@type": "Brand", name: vehicle.manufacturer } }
          : {}),
        ...(vehicle.specs.transmission
          ? { vehicleTransmission: vehicle.specs.transmission }
          : {}),
        ...(vehicle.specs.fuelType ? { fuelType: vehicle.specs.fuelType } : {}),
        ...(vehicle.specs.color ? { color: vehicle.specs.color } : {}),
        ...(hasFourDigitYear ? { vehicleModelDate: year } : {}),
        ...(offer ? { offers: offer } : {}),
      },
      {
        "@type": "Service",
        name: `${vehicle.name} — ${serviceTitle}`,
        description: vehicle.tagline || vehicle.description,
        url: vehicleUrl,
        provider: { "@id": `${SITE_URL}/#business` },
        areaServed: { "@type": "Country", name: "Sri Lanka" },
      },
    ],
  };

  return (
    <PublicShell theme={pageTheme}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <VehicleDetailExperience
        service={service}
        vehicle={vehicle}
        relatedVehicles={relatedVehicles}
        whatsappUrl={whatsappUrl}
        labels={labels}
      />
    </PublicShell>
  );
}
