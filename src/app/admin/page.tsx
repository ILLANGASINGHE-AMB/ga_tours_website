import type { Metadata } from "next";
import { AdminUiProvider } from "@/components/admin/AdminUi";
import { AdminClient } from "@/components/admin/AdminClient";

export const metadata: Metadata = {
  title: "Admin CMS Panel | GA Tours",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return (
    <AdminUiProvider>
      <AdminClient />
    </AdminUiProvider>
  );
}
