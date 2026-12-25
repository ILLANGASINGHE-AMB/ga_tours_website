import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { GuidedInquiry } from "@/components/contact/GuidedInquiry";
import { SITE_URL, buildBreadcrumbNode, resolvePageSeo, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const { title, description, ogImage } = resolvePageSeo("/contact", db.seo, ["/contact-us"]);
  return {
    title,
    description,
    alternates: { canonical: "/contact" },
    openGraph: { title, description, url: "/contact", type: "website", images: [ogImage] },
    twitter: { card: "summary_large_image", title, description, images: [ogImage] },
  };
}

export default async function ContactPage() {
  const { vehicles, services, settings } = await getPublicData();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Contact Us", path: "/contact" },
      ]),
      {
        "@type": "ContactPage",
        name: "Contact GA Tours and Rent a Car",
        url: `${SITE_URL}/contact`,
        mainEntity: { "@id": `${SITE_URL}/#business` },
      },
    ],
  };

  return (
    <PublicShell theme="contact">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <GuidedInquiry
        vehicles={vehicles}
        services={services}
        whatsappNumber={settings.whatsappDefault}
      />
    </PublicShell>
  );
}
