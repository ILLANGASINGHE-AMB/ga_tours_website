import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { WeddingEventsExperience } from "@/components/events/WeddingEventsExperience";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/wedding-and-events");
  return {
    title: seo?.title || "Wedding & Events | GA Tours",
    description: seo?.description,
  };
}

export default function WeddingAndEventsPage() {
  const data = getPublicData();
  const vehicles = data.vehicles.filter(
    (v) => v.service === "wedding-and-events"
  );
  const faqs = data.faqs.filter(
    (f) => f.service === "wedding-and-events" || f.service === "general"
  );

  return (
    <PublicShell theme="wedding-and-events">
      <WeddingEventsExperience
        vehicles={vehicles}
        faqs={faqs}
        whatsappFallback={data.settings.whatsappEvents}
      />
    </PublicShell>
  );
}
