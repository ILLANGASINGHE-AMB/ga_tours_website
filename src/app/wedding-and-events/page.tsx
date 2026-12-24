import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { WeddingEventsExperience } from "@/components/events/WeddingEventsExperience";
import { getSiteContent } from "@/lib/content";
import { SITE_URL, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/wedding-and-events");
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
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
  };
}

export default async function WeddingAndEventsPage() {
  const [data, { services }] = await Promise.all([getPublicData(), getSiteContent()]);
  const service = services.find((s) => s.slug === "wedding-and-events");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "wedding-and-events");
  const faqs = data.faqs.filter((f) => f.service === "wedding-and-events" || f.service === "general");

  const structuredGraph: Record<string, unknown>[] = [
    buildBreadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Weddings & Events", path: "/wedding-and-events" },
    ]),
    {
      "@type": "Service",
      name: service.title || "Wedding Car Hire & Event Transportation Sri Lanka",
      description: service.summary || service.description,
      url: `${SITE_URL}/wedding-and-events`,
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
    <PublicShell theme="wedding-and-events">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd({ "@context": "https://schema.org", "@graph": structuredGraph }) }}
      />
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
