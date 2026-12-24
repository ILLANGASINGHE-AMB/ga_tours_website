import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicShell, type PageTheme } from "@/components/PublicShell";
import { VehicleDetailExperience } from "@/components/VehicleDetailExperience";
import { getPublicData } from "@/lib/store";
import { buildWhatsAppUrl } from "@/lib/utils";
import type { ServiceSlug } from "@/types/cms";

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

  const pageTheme: PageTheme =
    service === "rent-a-car" || service === "tourism" || service === "wedding-and-events"
      ? service
      : "our-fleet";

  if (!vehicle) {
    return (
      <PublicShell theme={pageTheme}>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Vehicle not found
          </h1>
          <p className="mt-3 text-sm text-ink-muted">
            This vehicle may be archived or unavailable.
          </p>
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
    `Hello ${data.settings.companyName}, I would like to inquire about the ${vehicle.name}.`
  );

  return (
    <PublicShell theme={pageTheme}>
      <VehicleDetailExperience
        service={service}
        vehicle={vehicle}
        relatedVehicles={relatedVehicles}
        whatsappUrl={whatsappUrl}
      />
    </PublicShell>
  );
}
