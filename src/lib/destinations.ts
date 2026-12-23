export const destinationSlides = [
  ["DISCOVER SRI LANKA", "Discover Sri Lanka", "Explore ancient landmarks, lush mountains and unforgettable coastal destinations with GA Tours.", "sigiriya", "62%"],
  ["HILL COUNTRY ESCAPES", "Hill Country", "Discover misty tea plantations, winding mountain routes and the natural beauty of Ella.", "ella-tea-country", "55%"],
  ["EXPLORE THE COAST", "Coastal Escapes", "Explore historic Galle Fort, tropical beaches and golden sunsets along Sri Lanka's coast.", "galle-fort", "40%"],
];

const catalog = [
  {
    name: "Sigiriya", area: "Matale", slug: "sigiriya",
    description: "Climb through terraced gardens and the Lion’s Paw gateway to the ruins of a royal fortress atop a rock that rises above the central plains.",
    highlights: ["Rock fortress", "Water gardens", "Summit views"],
    nearby: ["Pidurangala Rock", "Dambulla Cave Temple"],
  },
  {
    name: "Nine Arch Bridge", area: "Ella", slug: "nine-arch-bridge",
    description: "This railway viaduct curves across a green valley near Ella. Follow a footpath to a hillside viewpoint to see its nine masonry arches framed by tea country.",
    highlights: ["Railway viaduct", "Valley viewpoints", "Tea-country walks"],
    nearby: ["Little Adam’s Peak", "Ella town"],
  },
  {
    name: "Galle Fort", area: "Galle", slug: "galle-fort",
    description: "Walk along sea-facing ramparts and through lanes lined with historic buildings, small museums and cafés. The lighthouse is a landmark at the southeastern edge of the fort.",
    highlights: ["Seafront ramparts", "Galle Lighthouse", "Historic streets"],
    nearby: ["Unawatuna Beach", "Japanese Peace Pagoda"],
  },
  {
    name: "Nuwara Eliya", area: "Central Province", slug: "nuwara-eliya",
    description: "Cool hill-country air, tea estates and lakeside walks make Nuwara Eliya a base for exploring Sri Lanka’s central highlands.",
    highlights: ["Tea estates", "Gregory Lake", "Highland scenery"],
    nearby: ["Hakgala Botanical Garden", "Lover’s Leap Waterfall"],
  },
  {
    name: "Mirissa Beach", area: "Matara", slug: "mirissa-beach",
    description: "Mirissa’s palm-lined bay is a south-coast stop for beach walks, ocean views and boat trips when conditions allow.",
    highlights: ["Palm-lined bay", "Coastal sunsets", "Seasonal boat trips"],
    nearby: ["Coconut Tree Hill", "Weligama Bay"],
  },
  {
    name: "Temple of the Tooth", area: "Kandy", slug: "kandy-temple",
    description: "Beside Kandy Lake, this active Buddhist temple houses a relic traditionally venerated as a tooth of the Buddha. Its shrine rooms and courtyards are part of Kandy’s historic royal precinct.",
    highlights: ["Sacred shrine", "Temple architecture", "Kandy Lake"],
    nearby: ["Royal Palace of Kandy", "Royal Botanic Gardens, Peradeniya"],
  },
  {
    name: "Horton Plains", area: "Central Highlands", slug: "horton-plains",
    description: "Walk through open montane grassland and cloud forest on the high plateau. The trail takes in the World’s End escarpment and Baker’s Falls.",
    highlights: ["World’s End", "Baker’s Falls", "Cloud forest"],
    nearby: ["Ohiya", "Pattipola"],
  },
  {
    name: "Yala National Park", area: "Southern Sri Lanka", slug: "yala-national-park",
    description: "Explore dry woodland, open grassland and lagoons on a guided safari. The park supports elephants, leopards and many bird species, with sightings varying by visit.",
    highlights: ["Guided safaris", "Wildlife viewing", "Lagoons and scrubland"],
    nearby: ["Kataragama", "Tissamaharama"],
  },
];

export const DEFAULT_DESTINATIONS = catalog.map((entry) => ({
  ...entry,
  image: "/images/destinations/destinations/" + entry.slug + ".webp",
}));

export const heroImage = (slug: string) => "/images/destinations/hero/" + slug + ".webp";

