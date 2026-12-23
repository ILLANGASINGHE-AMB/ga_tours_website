import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { RentACarExperience } from "@/components/rent-a-car/RentACarExperience";
import { getSiteContent } from "@/lib/content";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/rent-a-car");
  return {
    title: seo?.title || "Rent a Car | GA Tours",
    description: seo?.description,
  };
}

export default async function RentACarPage() {
  const data = await getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "rent-a-car");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "rent-a-car");
  const faqs = data.faqs.filter((f) => f.service === "rent-a-car" || f.service === "general");

  return (
    <PublicShell theme="rent-a-car">
      <RentACarExperience
        service={service}
        vehicles={vehicles}
        faqs={faqs}
        whatsappFallback={data.settings.whatsappRentACar || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
