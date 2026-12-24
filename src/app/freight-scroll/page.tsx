import type { Metadata } from "next";
import FreightScroll from "./FreightScroll";
import { getSiteContent } from "@/lib/content";

export const metadata: Metadata = {
  title: "Freight Scroll Experience",
  description: "A scroll-controlled aerial freight journey.",
  robots: { index: false, follow: false },
};

export default async function FreightScrollPage() {
  const { freight } = await getSiteContent();
  return <main><FreightScroll content={freight} /></main>;
}

