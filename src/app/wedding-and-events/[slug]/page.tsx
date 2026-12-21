import { VehicleDetailView } from "@/components/VehicleDetailView";

export const dynamic = "force-dynamic";

export default async function EventVehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VehicleDetailView service="wedding-and-events" slug={slug} />;
}
