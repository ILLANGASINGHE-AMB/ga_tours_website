import { VehicleDetailView } from "@/components/VehicleDetailView";

export const dynamic = "force-dynamic";

export default async function TourismVehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VehicleDetailView service="tourism" slug={slug} />;
}
