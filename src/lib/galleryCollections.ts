import type { GalleryCategory, GalleryItem } from "@/types/cms";

export interface GalleryCollection {
  slug: string;
  title: string;
  subtitle: string;
  coverImage: string;
  coverAlt: string;
  categories: readonly GalleryCategory[];
  curatedPhotos: readonly {
    id: string;
    title: string;
    caption: string;
    image: string;
    alt: string;
    category: GalleryCategory;
  }[];
}

export const GALLERY_COLLECTIONS: readonly GalleryCollection[] = [
  {
    slug: "wildlife",
    title: "Wildlife & Nature",
    subtitle: "Misty highlands, national parks and untouched island wilderness.",
    coverImage: "/images/destinations/destinations/yala-national-park.webp",
    coverAlt: "Wildlife safari and natural landscapes in Yala National Park, Sri Lanka",
    categories: ["Company"],
    curatedPhotos: [
      {
        id: "col-wild-1",
        title: "Yala National Park",
        caption: "Coastal wilderness and unforgettable wildlife safaris in southern Sri Lanka.",
        image: "/images/destinations/destinations/yala-national-park.webp",
        alt: "Yala National Park wilderness landscape in Sri Lanka",
        category: "Tourism",
      },
      {
        id: "col-wild-2",
        title: "Horton Plains Highlands",
        caption: "Cloud forests, misty grasslands and dramatic highland escarpments.",
        image: "/images/destinations/destinations/horton-plains.webp",
        alt: "Misty plains and rolling hills at Horton Plains, Sri Lanka",
        category: "Tourism",
      },
      {
        id: "col-wild-3",
        title: "Ella Tea Country",
        caption: "Rolling emerald plantations framed by mountain mist at dawn.",
        image: "/images/destinations/hero/ella-tea-country.webp",
        alt: "Sunrise over Ella tea country highlands in Sri Lanka",
        category: "Tourism",
      },
      {
        id: "col-wild-4",
        title: "Mirissa Coastline",
        caption: "Palm-fringed golden bays and calm tropical waters along the south coast.",
        image: "/images/destinations/destinations/mirissa-beach.webp",
        alt: "Mirissa Beach tropical coastline in southern Sri Lanka",
        category: "Tourism",
      },
    ],
  },
  {
    slug: "vehicles",
    title: "Our Vehicle Collection",
    subtitle: "Clean, comfortable and meticulously maintained vehicles for every route.",
    coverImage: "/images/toyota-hiace.jpg",
    coverAlt: "White Toyota HiAce tour van driving through Sri Lankan tea country",
    categories: ["Vehicles"],
    curatedPhotos: [
      {
        id: "col-veh-1",
        title: "Toyota HiAce Tour Van",
        caption: "Spacious air-conditioned comfort for family and group island tours.",
        image: "/images/toyota-hiace.jpg",
        alt: "Toyota HiAce tour van on a scenic highland road",
        category: "Vehicles",
      },
      {
        id: "col-veh-2",
        title: "Suzuki Wagon R 01",
        caption: "Fuel-efficient automatic hatchback ideal for flexible self-drive travel.",
        image: "/images/suzuki-wagon-r-01.jpg",
        alt: "Pearl white Suzuki Wagon R parked on a sunlit driveway",
        category: "Vehicles",
      },
      {
        id: "col-veh-3",
        title: "Suzuki Wagon R 02",
        caption: "Well-maintained compact city car ready for daily commutes and errands.",
        image: "/images/suzuki-wagon-r-02.jpg",
        alt: "Suzuki Wagon R compact rental hatchback",
        category: "Vehicles",
      },
      {
        id: "col-veh-4",
        title: "Toyota Aqua Hybrid",
        caption: "Quiet hybrid efficiency for coastal journeys and airport transfers.",
        image: "/images/toyota-aqua.jpg",
        alt: "Toyota Aqua hybrid on a palm-lined coastal road",
        category: "Vehicles",
      },
      {
        id: "col-veh-5",
        title: "Toyota Land Cruiser Prado",
        caption: "Commanding luxury SUV for executive travel and grand occasions.",
        image: "/images/toyota-prado.jpg",
        alt: "Pearl-white Toyota Prado luxury SUV at a tropical villa",
        category: "Vehicles",
      },
      {
        id: "col-veh-6",
        title: "Mercedes-Benz Sedan",
        caption: "Refined obsidian-black sedan prepared for VIP and bridal arrivals.",
        image: "/images/mercedes-benz-sedan.jpg",
        alt: "Black Mercedes-Benz executive sedan",
        category: "Vehicles",
      },
    ],
  },
  {
    slug: "weddings",
    title: "Weddings",
    subtitle: "Graceful bridal arrivals and timeless presentation for your wedding day.",
    coverImage: "/images/mercedes-benz-sedan.jpg",
    coverAlt: "Black Mercedes-Benz wedding car with ivory ribbon in front of a grand villa",
    categories: ["Weddings"],
    curatedPhotos: [
      {
        id: "col-wed-1",
        title: "Mercedes-Benz Bridal Arrival",
        caption: "Obsidian-black Mercedes-Benz styled with ivory ribbons for wedding ceremonies.",
        image: "/images/mercedes-benz-sedan.jpg",
        alt: "Black Mercedes-Benz sedan styled for a wedding arrival",
        category: "Weddings",
      },
      {
        id: "col-wed-2",
        title: "Toyota Prado Bridal Convoy",
        caption: "Pearl-white luxury SUV accompanying wedding parties with effortless comfort.",
        image: "/images/toyota-prado.jpg",
        alt: "White Toyota Prado prepared for wedding entourage transport",
        category: "Weddings",
      },
      {
        id: "col-wed-3",
        title: "Highland Portrait Backdrop",
        caption: "Scenic hill-country routes ideal for wedding photography and retreats.",
        image: "/images/tourism-highlands.jpg",
        alt: "Lush Sri Lankan tea plantations for wedding photography",
        category: "Weddings",
      },
    ],
  },
  {
    slug: "tourism",
    title: "Sri Lankan Adventures",
    subtitle: "Iconic heritage landmarks, scenic railways and coastal horizons across the island.",
    coverImage: "/images/destinations/hero/sigiriya.webp",
    coverAlt: "Golden sunrise illuminating Sigiriya Rock Fortress above misty jungle",
    categories: ["Tourism"],
    curatedPhotos: [
      {
        id: "col-tour-1",
        title: "Sigiriya Rock Fortress",
        caption: "Ancient royal citadel rising dramatically above the central plains at sunrise.",
        image: "/images/destinations/hero/sigiriya.webp",
        alt: "Sigiriya Rock Fortress at golden hour",
        category: "Tourism",
      },
      {
        id: "col-tour-2",
        title: "Nine Arch Bridge, Ella",
        caption: "Iconic stone railway viaduct curving through emerald hill-country tea estates.",
        image: "/images/destinations/destinations/nine-arch-bridge.webp",
        alt: "Nine Arch Bridge surrounded by lush greenery in Ella",
        category: "Tourism",
      },
      {
        id: "col-tour-3",
        title: "Galle Fort Sunset",
        caption: "Historic coastal ramparts and golden ocean light along the southern shore.",
        image: "/images/destinations/hero/galle-fort.webp",
        alt: "Galle Fort lighthouse and palm trees at sunset",
        category: "Tourism",
      },
      {
        id: "col-tour-4",
        title: "Temple of the Tooth, Kandy",
        caption: "Sacred cultural heritage beside serene Kandy Lake in the royal capital.",
        image: "/images/destinations/destinations/kandy-temple.webp",
        alt: "Temple of the Tooth in Kandy, Sri Lanka",
        category: "Tourism",
      },
      {
        id: "col-tour-5",
        title: "Nuwara Eliya Estates",
        caption: "Cool mountain air, manicured tea hills and colonial highland charm.",
        image: "/images/destinations/destinations/nuwara-eliya.webp",
        alt: "Nuwara Eliya tea plantations in the central highlands",
        category: "Tourism",
      },
      {
        id: "col-tour-6",
        title: "Sri Lanka Highland Routes",
        caption: "Private touring routes winding through misty central mountain passes.",
        image: "/images/tourism-highlands.jpg",
        alt: "Winding mountain road through emerald tea estates",
        category: "Tourism",
      },
    ],
  },
  {
    slug: "events",
    title: "Special Events",
    subtitle: "Executive arrivals, private celebrations and thoughtfully coordinated transport.",
    coverImage: "/images/toyota-prado.jpg",
    coverAlt: "Pearl-white Toyota Land Cruiser Prado arriving at a luxury tropical resort",
    categories: ["Events"],
    curatedPhotos: [
      {
        id: "col-evt-1",
        title: "Toyota Prado Resort Arrival",
        caption: "Prestigious pearl-white SUV for VIP arrivals, galas and private events.",
        image: "/images/toyota-prado.jpg",
        alt: "Toyota Prado luxury SUV at a tropical resort entrance",
        category: "Events",
      },
      {
        id: "col-evt-2",
        title: "Executive Mercedes-Benz",
        caption: "Chauffeured luxury sedan tailored for corporate delegations and celebrations.",
        image: "/images/mercedes-benz-sedan.jpg",
        alt: "Mercedes-Benz executive event vehicle",
        category: "Events",
      },
      {
        id: "col-evt-3",
        title: "Group Event Transfers",
        caption: "Coordinated Toyota HiAce transport keeping guests comfortable and on schedule.",
        image: "/images/toyota-hiace.jpg",
        alt: "Toyota HiAce passenger van for group event transfers",
        category: "Events",
      },
    ],
  },
];

export function getGalleryCollection(
  slug: string,
  collections: readonly GalleryCollection[] = GALLERY_COLLECTIONS,
): GalleryCollection | undefined {
  return collections.find((collection) => collection.slug === slug);
}

export function getCollectionPhotos(
  collection: GalleryCollection,
  cmsGallery: GalleryItem[],
): GalleryItem[] {
  const seen = new Set<string>();
  const result: GalleryItem[] = [];

  for (const item of cmsGallery) {
    if (item.visible && collection.categories.includes(item.category) && !seen.has(item.image)) {
      seen.add(item.image);
      result.push(item);
    }
  }

  collection.curatedPhotos.forEach((photo, index) => {
    if (seen.has(photo.image)) return;
    seen.add(photo.image);
    result.push({
      id: photo.id,
      title: photo.title,
      caption: photo.caption,
      category: photo.category,
      image: photo.image,
      alt: photo.alt,
      featured: true,
      visible: true,
      order: result.length + index + 1,
    });
  });

  return result;
}
