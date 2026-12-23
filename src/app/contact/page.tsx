import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { GuidedInquiry } from "@/components/contact/GuidedInquiry";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/contact" || s.path === "/contact-us");
  return {
    title: seo?.title || "Contact Us | GA Tours",
    description:
      seo?.description ||
      "Start a guided inquiry for Sri Lanka tours, vehicle rentals, or wedding and event transport with GA Tours.",
  };
}

export default async function ContactPage() {
  const { vehicles, settings } = await getPublicData();

  return (
    <PublicShell theme="contact">
      <GuidedInquiry vehicles={vehicles} whatsappNumber={settings.whatsappDefault} />
    </PublicShell>
  );
}
