import { VehicleDetailView } from "@/components/VehicleDetailView";

export const dynamic = "force-dynamic";

export default async function RentVehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VehicleDetailView service="rent-a-car" slug={slug} />;
}
