export type CollectionPlaceItem = {
  id: string;
  name: string;
  kind: string;
  distanceKm: number;
  address?: string;
  description?: string | null;
  imageUrl?: string | null;
  href: string;
  external?: boolean;
};

export type RouteCollection = {
  slug: string;
  label: string;
  title: string;
  heading: string;
  description: string;
  intro: string;
  ogKind: string;
  matches: (item: Pick<CollectionPlaceItem, "kind" | "distanceKm" | "name" | "description">) => boolean;
  faqs: ReadonlyArray<{ question: string; answer: string }>;
};

const normalized = (value: string | null | undefined) =>
  (value ?? "").toLowerCase();

export const ROUTE_COLLECTIONS: readonly RouteCollection[] = [
  {
    slug: "under-100-km",
    label: "Under 100 km morning rides",
    title: "Bike Rides Under 100 km from Bangalore | Bangalore Bikes",
    heading: "Bike rides under 100 km from Bangalore",
    description:
      "Dawn and half-day motorcycle rides within 100 km of Bengaluru—hills, dams, lakes, and breakfast corridors mapped by r/BangaloreBikes riders.",
    intro:
      "Short morning runs let you clear Bengaluru junctions before 7:00 AM, ride open tarmac or twisties, catch breakfast, and return home before afternoon heat. All distances shown are straight-line kilometres from central Bengaluru; expect actual road mileage to run 15–30% higher.",
    ogKind: "Morning Rides · < 100 km",
    matches: (item) => item.distanceKm > 0 && item.distanceKm <= 100,
    faqs: [
      {
        question: "What time should I start a sub-100 km bike ride in Bangalore?",
        answer:
          "Roll out between 5:30 AM and 6:15 AM to cross Outer Ring Road, Hebbal, Silk Board, or Gorguntepalya before weekend morning traffic builds.",
      },
      {
        question: "Which routes under 100 km work best for new riders?",
        answer:
          "Multi-lane highway runs toward Hoskote, Kolar, Krishnagiri Dam, and Kanva Reservoir offer wider lanes and gentler turns than crowded dawn climbs like Nandi Hills.",
      },
    ],
  },
  {
    slug: "breakfast-rides",
    label: "Breakfast stops & highway runs",
    title: "Breakfast Bike Rides & Highway Stops Near Bangalore | Bangalore Bikes",
    heading: "Breakfast bike rides & highway stops near Bangalore",
    description:
      "Classic Sunday morning motorcycle breakfast loops out of Bengaluru across NH 44, NH 75 (Kolar & Kunigal), Kanakapura Road, and Ramanagara.",
    intro:
      "Highway breakfast rides are the easiest way to meet fellow riders or stretch your legs on an early Sunday morning. Pair a 40–110 km tarmac cruise with dependable early-opening highway tiffin stops before traffic builds.",
    ogKind: "Breakfast Runs",
    matches: (item) => {
      const k = normalized(item.kind);
      const t = `${normalized(item.name)} ${normalized(item.description)}`;
      return (
        k.includes("food") ||
        t.includes("idli") ||
        t.includes("dosa") ||
        t.includes("breakfast") ||
        t.includes("tiffin") ||
        t.includes("mess")
      );
    },
    faqs: [
      {
        question: "Which highway around Bangalore is best for a fast Sunday breakfast ride?",
        answer:
          "Old Madras Road (NH 75) east toward Hoskote, Kolar, and Mulbagal has wide four-lane tarmac, while NH 75 west via Nelamangala toward Kunigal suits riders starting from West or North-West Bengaluru.",
      },
      {
        question: "Are two-wheelers allowed on the Bengaluru–Mysuru Expressway for breakfast runs?",
        answer:
          "No. Two-wheelers must stick to the toll-free parallel service roads and Old Mysuru Road alignment toward Bidadi, Ramanagara, and Channapatna.",
      },
    ],
  },
  {
    slug: "hills-and-ghats",
    label: "Hills, viewpoints & ghats",
    title: "Hill Stations & Ghat Bike Rides Near Bangalore | Bangalore Bikes",
    heading: "Hill stations & ghat bike rides near Bangalore",
    description:
      "Hairpins, dawn ridgelines, and Western and Eastern Ghats motorcycle destinations from Bengaluru—from Nandi Hills and Yelagiri to Coorg, Charmadi, and Kolli Hills.",
    intro:
      "From quick 50 km dawn ridge climbs north of Hebbal to full 200+ km Western and Eastern Ghats switchback tours, these hill routes bring elevation, cool air, and flowing corners within reach of Bengaluru.",
    ogKind: "Hills & Ghats",
    matches: (item) => {
      const k = normalized(item.kind);
      const t = `${normalized(item.name)} ${normalized(item.description)}`;
      return (
        k.includes("viewpoint") ||
        k.includes("hill") ||
        k.includes("trek") ||
        t.includes("ghat") ||
        t.includes("hairpin") ||
        t.includes("peak") ||
        t.includes("betta")
      );
    },
    faqs: [
      {
        question: "When is the best time to ride Western Ghats routes like Charmadi, Coorg, or Bisle?",
        answer:
          "Post-monsoon through winter (September to February) offers lush scenery with dry or predictable tarmac. Mid-monsoon brings heavy rain, low fog, and slick moss on steep hairpins.",
      },
      {
        question: "Do Karnataka hill rides require forest permits or gate timings?",
        answer:
          "Yes, several reserves enforce rules: Nandi Hills gates open at 6:00 AM, Skandagiri treks require advance online permits via Aranya Vihaara, and Bandipur/Mudumalai highways close completely from 9:00 PM to 6:00 AM.",
      },
    ],
  },
  {
    slug: "waterfalls-and-lakes",
    label: "Waterfalls, dams & lakes",
    title: "Waterfall, Dam & Lake Bike Rides Near Bangalore | Bangalore Bikes",
    heading: "Waterfall, dam & lake bike rides near Bangalore",
    description:
      "Reservoir loops, Cauvery river valleys, and monsoon cascades for motorcyclists riding out of Bengaluru.",
    intro:
      "Water bodies around Bengaluru make cool morning destinations just off Kanakapura Road, Magadi, and the Cauvery basin. River crossings and forest checkposts close early, so plan arrival times conservatively.",
    ogKind: "Waterfalls & Dams",
    matches: (item) => {
      const k = normalized(item.kind);
      const t = `${normalized(item.name)} ${normalized(item.description)}`;
      return (
        k.includes("water") ||
        t.includes("falls") ||
        t.includes("dam") ||
        t.includes("reservoir") ||
        t.includes("lake") ||
        t.includes("river") ||
        t.includes("confluence")
      );
    },
    faqs: [
      {
        question: "When do waterfalls around Bangalore have good flow?",
        answer:
          "Shivanasamudra, Chunchi Falls, Thottikallu (TK Falls), and Hogenakkal flow strongest between July and December after monsoon and dam releases.",
      },
      {
        question: "Can bikes ride right up to dams and reservoirs?",
        answer:
          "Most reservoirs allow parking near the outer bund or viewpoint, while forest-edge gates such as Sangama and Mekedatu restrict vehicle access past designated checkpoints or before dusk.",
      },
    ],
  },
  {
    slug: "forts-and-heritage",
    label: "Forts & heritage sites",
    title: "Fort & Heritage Bike Rides Near Bangalore | Bangalore Bikes",
    heading: "Fort & heritage bike rides near Bangalore",
    description:
      "Stone hill forts, Hoysala and Vijayanagara temples, and historic routes within day-ride and weekend range of Bengaluru.",
    intro:
      "Karnataka and border regions surrounding Bengaluru preserve dozens of monolith hill forts, stepwells, and historic temple towns accessible by well-paved state and national highways.",
    ogKind: "Forts & Heritage",
    matches: (item) => {
      const k = normalized(item.kind);
      const t = `${normalized(item.name)} ${normalized(item.description)}`;
      return (
        k.includes("fort") ||
        k.includes("heritage") ||
        k.includes("piligrim") ||
        t.includes("fort") ||
        t.includes("temple") ||
        t.includes("ruins")
      );
    },
    faqs: [
      {
        question: "Which fort bike rides are closest to Bengaluru?",
        answer:
          "Savandurga, Makalidurga, Gudibande Fort, and Bhairavadurga all sit within roughly 33–80 km straight line of central Bengaluru.",
      },
      {
        question: "Is gear storage available at fort trailheads?",
        answer:
          "Small fort trailheads rarely have guarded lockers. Carry a steel cable lock for helmets and pack valuables in a light backpack when walking up fort steps.",
      },
    ],
  },
  {
    slug: "weekend-tours",
    label: "Weekend tours (150–400 km)",
    title: "Weekend Motorcycle Trips from Bangalore (150–400 km) | Bangalore Bikes",
    heading: "Weekend motorcycle tours (150–400 km from Bangalore)",
    description:
      "Long-day and overnight motorcycle touring destinations out of Bengaluru: Coorg, Chikkamagaluru, Sakleshpura, Ooty, Kotagiri, Kolli Hills, Valparai, Hampi, and Gandikota.",
    intro:
      "For Saturday–Sunday overnights or three-day long weekends, Karnataka, Tamil Nadu, and Andhra Pradesh offer ghat passes, boulder canyons, and coffee-estate hill towns reachable comfortably on one tank range at a time.",
    ogKind: "Weekend Touring",
    matches: (item) => item.distanceKm >= 145 && item.distanceKm <= 420,
    faqs: [
      {
        question: "Can 150cc–250cc motorcycles comfortably do weekend tours from Bangalore?",
        answer:
          "Yes. At 75–90 km/h cruising speeds, most 150cc–250cc bikes cover 200–300 km corridors to Coorg, Yelagiri, Yercaud, or Chikkamagaluru smoothly in half a day with relaxed fuel stops.",
      },
      {
        question: "What checks matter most before an overnight ghat ride?",
        answer:
          "Check cold tyre pressure, brake pad thickness, chain slack, headlights, and valid RC/insurance/PUC documents before rolling out, and avoid riding forest highways after dusk.",
      },
    ],
  },
];

export function getRouteCollection(slug: string): RouteCollection | undefined {
  return ROUTE_COLLECTIONS.find((c) => c.slug === slug);
}

export function filterCollectionPlaces(
  collection: RouteCollection,
  items: ReadonlyArray<CollectionPlaceItem>,
): CollectionPlaceItem[] {
  return [...items]
    .filter((item) => collection.matches(item))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name));
}
