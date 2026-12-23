import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { TourismExperience } from "@/components/tourism/TourismExperience";
import { getSiteContent } from "@/lib/content";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/tourism");
  return {
    title: seo?.title || "Tourism Transport | GA Tours",
    description: seo?.description,
  };
}

export default async function TourismPage() {
  const data = await getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "tourism");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "tourism");
  const faqs = data.faqs.filter((f) => f.service === "tourism" || f.service === "general");

  return (
    <PublicShell theme="tourism">
      <TourismExperience
        vehicles={vehicles}
        faqs={faqs}
        whatsappFallback={data.settings.whatsappTourism || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
