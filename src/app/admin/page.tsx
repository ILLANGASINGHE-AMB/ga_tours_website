import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_GATE_HEADER, getAdminGateToken } from "@/lib/adminPath";
import { AdminUiProvider } from "@/components/admin/AdminUi";
import { AdminClient } from "@/components/admin/AdminClient";

export const metadata: Metadata = {
  title: "Admin CMS Panel | GA Tours",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // Defense-in-depth: only allow rendering when rewritten through the hidden secret URL in middleware.
  const headerStore = await headers();
  if (headerStore.get(ADMIN_GATE_HEADER) !== (await getAdminGateToken())) {
    notFound();
  }

  return (
    <AdminUiProvider>
      <AdminClient />
    </AdminUiProvider>
  );
}
