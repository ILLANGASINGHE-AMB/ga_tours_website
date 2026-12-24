import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetExplorer } from "@/components/FleetExplorer";
import { buildBreadcrumbJsonLd, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/our-fleet");
  const title =
    seo?.title ||
    "Our Fleet | Cars, SUVs, Vans & Wedding Vehicles — GA Tours Sri Lanka";
  const description =
    seo?.description ||
    "Browse our complete Sri Lanka vehicle hire fleet including Suzuki Wagon R, Toyota Aqua, Toyota HiAce van rental, Mercedes-Benz sedan & Toyota Prado.";
  return {
    title,
    description,
    alternates: { canonical: "/our-fleet" },
    openGraph: { title, description, url: "/our-fleet", type: "website", images: ["/images/og-preview.jpg"] },
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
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
