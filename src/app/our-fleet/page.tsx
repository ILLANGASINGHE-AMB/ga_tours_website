import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetExplorer } from "@/components/FleetExplorer";
import {
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbNode,
  buildSocialMetadata,
  resolvePageSeo,
  serializeJsonLd,
} from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const { title, description, ogImage } = resolvePageSeo("/our-fleet", db.seo);
  return {
    title,
    description,
    alternates: { canonical: "/our-fleet" },
    ...buildSocialMetadata({ title, description, url: "/our-fleet", image: ogImage }),
  };
}

export default async function OurFleetPage() {
  const data = await getPublicData();
  const structuredJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Our Fleet", path: "/our-fleet" },
      ]),
      {
        "@type": "CollectionPage",
        name: "Our Fleet",
        url: `${SITE_URL}/our-fleet`,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: data.vehicles.map((v, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: v.name,
            url: absoluteUrl(`/${v.service}/${v.slug}`),
          })),
        },
      },
    ],
  };
  return (
    <PublicShell theme="our-fleet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredJsonLd) }}
      />
      <FleetExplorer vehicles={data.vehicles} />
    </PublicShell>
  );
}
