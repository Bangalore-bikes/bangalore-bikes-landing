export const BENGALURU_AREAS = [
  "South / JP Nagar & Jayanagar",
  "South-East / HSR & Koramangala",
  "East / Whitefield",
  "North-East / Banaswadi & Indiranagar",
  "North / Hebbal & Yelahanka",
  "West / Rajajinagar & Mysuru Road",
] as const;

export type BengaluruArea = (typeof BENGALURU_AREAS)[number];

export interface WorkshopEntry {
  slug: string;
  name: string;
  area: BengaluruArea;
  specialities: string[];
  attribution: string;
  summary: string;
  disclaimer: string;
  mapUrl?: string;
  imageUrl?: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export const WORKSHOPS: readonly WorkshopEntry[] = [
  {
    slug: "pfb-customs",
    name: "PFB Customs",
    area: "South / JP Nagar & Jayanagar",
    specialities: ["General Service", "Engine & ABS", "Periodic Maintenance"],
    attribution: "Member report by u/AkhiHasItAll · source checked 17 November 2026",
    summary:
      "A rider reported trying PFB Customs after a community suggestion and noted improvements in engine smoothness, panel noise and ABS behaviour following the service.",
    disclaimer:
      "Based on member discussion and rider reviews below — confirm current hours, services, bike compatibility and estimate directly before visiting.",
    mapUrl: "https://maps.app.goo.gl/9KhxXEpBxS2HJLfK8?g_st=ic",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/comments/1smqhi8/service_update_with_location/",
    sourceLabel: "Original r/BangaloreBikes report",
  },
  {
    slug: "indimotard",
    name: "Indimotard",
    area: "East / Whitefield",
    specialities: ["Performance & Big Bikes", "Suspension & Track Prep", "Multi-brand Service"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Frequently recommended by East Bengaluru riders for meticulous periodic service, suspension work and higher-displacement multi-brand motorcycles.",
    disclaimer:
      "Community-mentioned workshop — call ahead to confirm appointment slots, spares lead times and pricing for your motorcycle.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "big-bear-customs",
    name: "Big Bear Customs",
    area: "South-East / HSR & Koramangala",
    specialities: ["Touring & Big Bikes", "Custom & Mods", "Multi-brand Service"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Often mentioned in Bengaluru threads for heavy-bike servicing, touring setups and custom troubleshooting; riders advise verifying their current bay address before riding in.",
    disclaimer:
      "Community-mentioned workshop — confirm current location, operating hours and service availability directly.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "hylander",
    name: "Hylander",
    area: "South-East / HSR & Koramangala",
    specialities: ["Royal Enfield", "Out-of-warranty Service", "Periodic Maintenance"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Cited by HSR Layout and Koramangala riders looking for an independent alternative for Royal Enfield servicing and regular maintenance.",
    disclaimer:
      "Community-mentioned workshop — confirm supported models, spares availability and estimate upfront.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "motospark",
    name: "Motospark",
    area: "South / JP Nagar & Jayanagar",
    specialities: ["Diagnostics", "Electrical", "Multi-brand Service"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Mentioned by South Bengaluru riders as a reliable independent option for multi-brand troubleshooting, electrical work and routine servicing.",
    disclaimer:
      "Community-mentioned workshop — verify exact model support and estimate before leaving your motorcycle.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "asura-garage",
    name: "Asura Garage",
    area: "South / JP Nagar & Jayanagar",
    specialities: ["General Service", "Touring Prep", "Custom Troubleshooting"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Independent South Bengaluru garage discussed by riders for general maintenance, mechanical diagnostics and pre-touring checks.",
    disclaimer:
      "Community-mentioned workshop — check hours, parts lead times and charges directly with the shop.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "bengaluru-motorcycles",
    name: "Bengaluru Motorcycles",
    area: "North-East / Banaswadi & Indiranagar",
    specialities: ["Multi-brand Service", "Mid & High CC", "Periodic Maintenance"],
    attribution: "Community-cited workshop in r/BangaloreBikes discussions",
    summary:
      "Independent garage in Ramaiah Layout, Kammanahalli (near Banaswadi / Kalyan Nagar) frequently recommended by East and North-East Bengaluru riders for transparent multi-brand and larger-displacement servicing.",
    disclaimer:
      "Community-mentioned workshop — call ahead to confirm appointment availability, bay timings and service estimates.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "lakshmi-bike-works",
    name: "Lakshmi Bike Works",
    area: "North / Hebbal & Yelahanka",
    specialities: ["Multi-brand Service", "KTM & Performance", "Scooters & Commuters"],
    attribution: "Community-cited workshop in Bengaluru rider threads",
    summary:
      "Independent multi-brand motorcycle and scooter workshop in Bhadrappa Layout near Hebbal, cited by North Bengaluru riders for methodical periodic maintenance on both commuters and KTM-class bikes.",
    disclaimer:
      "Community-mentioned workshop — confirm pricing, bay wait times and spare part availability before dropping your motorcycle.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
  {
    slug: "torque-center-zak",
    name: "Torque Center - Zak",
    area: "West / Rajajinagar & Mysuru Road",
    specialities: ["Engine Diagnostics", "Classics & 2-Strokes", "Performance Motorcycles"],
    attribution: "Community-cited specialist in Bengaluru rider forums",
    summary:
      "Veteran West Bengaluru workshop in Vijayanagar known among long-time motorcycle enthusiasts for complex engine rebuilds, troubleshooting, and classic Japanese two-stroke servicing.",
    disclaimer:
      "Community-mentioned specialist — call ahead or visit on weekday mornings to discuss diagnostics and turnaround time.",
    sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
    sourceLabel: "r/BangaloreBikes community",
  },
];

export function workshopBySlug(slug: string): WorkshopEntry | undefined {
  return WORKSHOPS.find((item) => item.slug === slug);
}
