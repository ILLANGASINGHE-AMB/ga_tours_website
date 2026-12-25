import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetExplorer } from "@/components/FleetExplorer";
import { buildBreadcrumbJsonLd, resolvePageSeo, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const { title, description, ogImage } = resolvePageSeo("/our-fleet", db.seo);
  return {
    title,
    description,
    alternates: { canonical: "/our-fleet" },
    openGraph: { title, description, url: "/our-fleet", type: "website", images: [ogImage] },
    twitter: { card: "summary_large_image", title, description, images: [ogImage] },
  };
}

export default async function OurFleetPage() {
  const data = await getPublicData();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Our Fleet", path: "/our-fleet" },
  ]);
  return (
    <PublicShell theme="our-fleet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <FleetExplorer vehicles={data.vehicles} />
    </PublicShell>
  );
}
