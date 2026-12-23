"use client";

import { useState } from "react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { BookingWizard } from "@/components/BookingWizard";
import { cn } from "@/lib/utils";

const SERVICE_TABS: { slug: ServiceSlug; label: string }[] = [
  { slug: "rent-a-car", label: "Rent a Car" },
  { slug: "tourism", label: "Tourism" },
  { slug: "wedding-and-events", label: "Wedding & Events" },
];

export function BookJourneyClient({
  vehicles,
  whatsappByService,
  initialService = "tourism",
}: {
  vehicles: Vehicle[];
  whatsappByService: Record<ServiceSlug, string>;
  initialService?: ServiceSlug;
}) {
  const [service, setService] = useState<ServiceSlug>(initialService);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap justify-center gap-2">
        {SERVICE_TABS.map((tab) => (
          <button
            key={tab.slug}
            type="button"
            onClick={() => setService(tab.slug)}
            className={cn(
              "rounded-full border px-5 py-2.5 text-sm font-semibold transition",
              service === tab.slug
                ? "border-ink bg-ink text-white"
                : "border-border-soft bg-white text-ink hover:border-ink/40"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <BookingWizard
        key={service}
        service={service}
        vehicles={vehicles}
        whatsappFallback={whatsappByService[service]}
      />
    </div>
  );
}
