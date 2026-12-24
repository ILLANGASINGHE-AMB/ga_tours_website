import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { RentACarExperience } from "@/components/rent-a-car/RentACarExperience";
import { getSiteContent } from "@/lib/content";
import { SITE_URL, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/rent-a-car");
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
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
  };
}

export default async function RentACarPage() {
  const [data, { services }] = await Promise.all([getPublicData(), getSiteContent()]);
  const service = services.find((s) => s.slug === "rent-a-car");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "rent-a-car");
  const faqs = data.faqs.filter((f) => f.service === "rent-a-car" || f.service === "general");

  const structuredGraph: Record<string, unknown>[] = [
    buildBreadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Rent a Car", path: "/rent-a-car" },
    ]),
    {
      "@type": "Service",
      name: service.title || "Rent a Car Sri Lanka",
      description: service.summary || service.description,
      url: `${SITE_URL}/rent-a-car`,
      provider: { "@id": `${SITE_URL}/#business` },
      areaServed: { "@type": "Country", name: "Sri Lanka" },
    },
  ];
  if (faqs.length > 0) {
    structuredGraph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return (
    <PublicShell theme="rent-a-car">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd({ "@context": "https://schema.org", "@graph": structuredGraph }) }}
      />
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
