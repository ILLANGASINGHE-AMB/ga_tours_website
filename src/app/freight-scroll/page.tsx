import type { Metadata } from "next";
import FreightScroll from "./FreightScroll";

export const metadata: Metadata = {
  title: "Freight Scroll Experience",
  description: "A scroll-controlled aerial freight journey.",
};

export default function FreightScrollPage() {
  return <main><FreightScroll /></main>;
}

