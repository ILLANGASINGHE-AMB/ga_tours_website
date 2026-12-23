import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { RentACarExperience } from "@/components/rent-a-car/RentACarExperience";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/rent-a-car");
  return {
    title: seo?.title || "Rent a Car | GA Tours",
    description: seo?.description,
  };
}

export default function RentACarPage() {
  const data = getPublicData();
  const service = data.services.find((s) => s.slug === "rent-a-car")!;
  const vehicles = data.vehicles.filter((v) => v.service === "rent-a-car");
  const faqs = data.faqs.filter(
    (f) => f.service === "rent-a-car" || f.service === "general"
  );

  return (
    <PublicShell theme="rent-a-car">
      <RentACarExperience
        service={service}
        vehicles={vehicles}
        faqs={faqs}
        whatsappFallback={data.settings.whatsappRentACar}
      />
    </PublicShell>
  );
}
