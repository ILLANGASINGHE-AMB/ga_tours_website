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
  const title =
    seo?.title ||
    "Wedding Car Hire & Event Transportation Sri Lanka — GA Tours";
  const description =
    seo?.description ||
    "Luxury wedding car hire Sri Lanka, bridal car rental, Mercedes-Benz & Toyota Prado chauffeur service, corporate event transportation, VIP travel, and wedding guest shuttles.";
  return {
    title,
    description,
    alternates: { canonical: "/wedding-and-events" },
    openGraph: { title, description, url: "/wedding-and-events", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function WeddingAndEventsPage() {
  const data = await getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "wedding-and-events");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "wedding-and-events");
  const faqs = data.faqs.filter((f) => f.service === "wedding-and-events" || f.service === "general");

  const faqJsonLd = faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  } : null;

  return (
    <PublicShell theme="wedding-and-events">
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <WeddingEventsExperience
        service={service}
        vehicles={vehicles}
        faqs={faqs}
        content={data.eventsPage}
        whatsappFallback={service.whatsappNumber || data.settings.whatsappEvents || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
