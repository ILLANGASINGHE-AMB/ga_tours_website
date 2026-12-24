import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { GuidedInquiry } from "@/components/contact/GuidedInquiry";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/contact" || s.path === "/contact-us");
  const title =
    seo?.title ||
    "Contact Us | Book Car Rental, Tours & Wedding Cars — GA Tours";
  const description =
    seo?.description ||
    "Book a rental car, CMB airport pickup, private driver tour, van hire, or wedding car quotation in Sri Lanka via WhatsApp, phone, or email.";
  return {
    title,
    description,
    alternates: { canonical: "/contact" },
    openGraph: { title, description, url: "/contact", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function ContactPage() {
  const { vehicles, services, settings } = await getPublicData();

  return (
    <PublicShell theme="contact">
      <GuidedInquiry
        vehicles={vehicles}
        services={services}
        whatsappNumber={settings.whatsappDefault}
      />
    </PublicShell>
  );
}
