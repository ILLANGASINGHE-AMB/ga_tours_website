import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { TourismExperience } from "@/components/tourism/TourismExperience";
import { getSiteContent } from "@/lib/content";
import { SITE_URL, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/tourism");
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
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
  };
}

export default async function TourismPage() {
  const [data, { services, destinations }] = await Promise.all([
    getPublicData(),
    getSiteContent(),
  ]);
  const service = services.find((s) => s.slug === "tourism");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "tourism");
  const faqs = data.faqs.filter((f) => f.service === "tourism" || f.service === "general");

  const structuredGraph: Record<string, unknown>[] = [
    buildBreadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Tourism", path: "/tourism" },
    ]),
    {
      "@type": "Service",
      name: service.title || "Tourism Services & Private Tours Sri Lanka",
      description: service.summary || service.description,
      url: `${SITE_URL}/tourism`,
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
    <PublicShell theme="tourism">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd({ "@context": "https://schema.org", "@graph": structuredGraph }) }}
      />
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
