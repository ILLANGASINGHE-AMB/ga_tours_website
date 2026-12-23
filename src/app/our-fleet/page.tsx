import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetExplorer } from "@/components/FleetExplorer";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/our-fleet");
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
  };
}

export default async function OurFleetPage() {
  const data = await getPublicData();
  return (
    <PublicShell theme="our-fleet">
      <FleetExplorer vehicles={data.vehicles} />
    </PublicShell>
  );
}
