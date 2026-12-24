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
  const title =
    seo?.title ||
    "Tourism Services, Private Tours & Airport Transfers Sri Lanka — GA Tours";
  const description =
    seo?.description ||
    "Book tourist transportation Sri Lanka, CMB airport pickup and drop-off, customized tour packages, private sightseeing tours, hotel transfers, and Toyota HiAce van rental with driver.";
  return {
    title,
    description,
    alternates: { canonical: "/tourism" },
    openGraph: { title, description, url: "/tourism", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function TourismPage() {
  const data = await getPublicData();
  const { services, destinations } = await getSiteContent();
  const service = services.find((s) => s.slug === "tourism");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "tourism");
  const faqs = data.faqs.filter((f) => f.service === "tourism" || f.service === "general");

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
    <PublicShell theme="tourism">
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <TourismExperience
        service={service}
        vehicles={vehicles}
        tourismCards={data.tourismCards}
        destinations={destinations}
        faqs={faqs}
        content={data.tourismPage}
        whatsappFallback={service.whatsappNumber || data.settings.whatsappTourism || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
