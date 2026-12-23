import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { WeddingEventsExperience } from "@/components/events/WeddingEventsExperience";
import { getSiteContent } from "@/lib/content";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/wedding-and-events");
  return {
    title: seo?.title || "Wedding & Events | GA Tours",
    description: seo?.description,
  };
}

export default async function WeddingAndEventsPage() {
  const data = await getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "wedding-and-events");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "wedding-and-events");
  const faqs = data.faqs.filter((f) => f.service === "wedding-and-events" || f.service === "general");

  return (
    <PublicShell theme="wedding-and-events">
      <WeddingEventsExperience
        vehicles={vehicles}
        faqs={faqs}
        whatsappFallback={data.settings.whatsappEvents || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
