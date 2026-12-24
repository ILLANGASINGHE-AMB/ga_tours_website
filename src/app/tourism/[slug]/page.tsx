import type { Metadata } from "next";
import { VehicleDetailView } from "@/components/VehicleDetailView";
import { generateVehicleMetadata } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return generateVehicleMetadata("tourism", slug);
}

export default async function TourismVehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VehicleDetailView service="tourism" slug={slug} />;
}
