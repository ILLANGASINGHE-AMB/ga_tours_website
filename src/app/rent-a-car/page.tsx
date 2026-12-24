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
  const title =
    seo?.title ||
    "Rent a Car Sri Lanka | Self-Drive & Chauffeur Car Rental — GA Tours";
  const description =
    seo?.description ||
    "Affordable car rental Sri Lanka for daily, weekly, and monthly self-drive or chauffeur-driven vehicle hire. Book Suzuki Wagon R, family cars, and SUVs with fast WhatsApp confirmation.";
  return {
    title,
    description,
    alternates: { canonical: "/rent-a-car" },
    openGraph: { title, description, url: "/rent-a-car", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function RentACarPage() {
  const data = await getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "rent-a-car");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "rent-a-car");
  const faqs = data.faqs.filter((f) => f.service === "rent-a-car" || f.service === "general");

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
    <PublicShell theme="rent-a-car">
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <RentACarExperience
        service={service}
        vehicles={vehicles}
        faqs={faqs}
        content={data.rentCarPage}
        whatsappFallback={data.settings.whatsappRentACar || data.settings.whatsappDefault}
      />
    </PublicShell>
  );
}
