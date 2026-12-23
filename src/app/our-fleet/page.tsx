import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetExplorer } from "@/components/FleetExplorer";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/our-fleet");
  return {
    title: seo?.title || "Our Fleet | GA Tours",
    description: seo?.description,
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
