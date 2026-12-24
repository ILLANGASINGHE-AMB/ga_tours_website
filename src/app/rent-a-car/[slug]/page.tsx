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
  return generateVehicleMetadata("rent-a-car", slug);
}

export default async function RentVehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VehicleDetailView service="rent-a-car" slug={slug} />;
}
