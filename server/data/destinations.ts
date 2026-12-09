import type { Destination, Highlight, Practical, StayOption, StayStyle } from "../../shared/types";

/**
 * Mock inventory for the demo provider.
 *
 * This data is intentionally realistic but entirely fictional: names of stays
 * and carriers are invented, and prices are generated deterministically from
 * this catalogue. The UI labels it as demo data everywhere it is shown.
 */

interface StaySeed {
  id: string;
  name: string;
  style: StayStyle;
  neighborhood: string;
  nightlyRate: number;
  rating: number;
  reviewCount: number;
  maxGuests: number;
  perks: string[];
  cancellation: string;
}

export interface DestinationRecord {
  id: string;
  name: string;
  country: string;
  region: string;
  tagline: string;
  description: string;
  tags: string[];
  bestMonths: string[];
  timezone: string;
  timezoneLabel: string;
  priceBand: string;
  currency: string;
  climateNote: string;
  highlights: Highlight[];
  practical: Practical;
  stays: StaySeed[];
  transport: {
    hub: string;
    hubName: string;
    flightMinutes: number;
    carriers: string[];
    trainMinutes?: number;
    trainCarrier?: string;
  };
}

const h = (
  title: string,
  blurb: string,
  category: Highlight["category"],
): Highlight => ({ title, blurb, category });

const p = (
  currency: string,
  language: string,
  plug: string,
  tipping: string,
  gettingAround: string,
): Practical => ({ currency, language, plug, tipping, gettingAround });

const stay = (
  id: string,
  name: string,
  style: StayStyle,
  neighborhood: string,
  nightlyRate: number,
  rating: number,
  reviewCount: number,
  maxGuests: number,
  perks: string[],
  cancellation: string,
): StaySeed => ({
  id,
  name,
  style,
  neighborhood,
  nightlyRate,
  rating,
  reviewCount,
  maxGuests,
  perks,
  cancellation,
});

const FREE_CANCEL = "Free cancellation until 7 days before arrival";
const PARTIAL_CANCEL = "50% refund until 14 days before arrival";

export const DESTINATIONS: DestinationRecord[] = [
  {
    id: "lisbon",
    name: "Lisbon",
    country: "Portugal",
    region: "Western Europe",
    tagline: "Tiled hills, late dinners, Atlantic light",
    description:
      "A walkable capital of miradouros and azulejo facades, with surf beaches and Sintra's palaces a short train ride away. Good value for Western Europe and excellent in shoulder season.",
    tags: ["coastal", "design", "food", "city", "warm", "value", "walkable"],
    bestMonths: ["Mar", "Apr", "May", "Sep", "Oct"],
    timezone: "Europe/Lisbon",
    timezoneLabel: "Western European Time",
    priceBand: "$$",
    currency: "EUR",
    climateNote: "Mild and bright most of the year; July–August is hot and busy.",
    highlights: [
      h("Alfama at dusk", "Steep lanes, fado drifting from open doors, and a view over the Tejo.", "culture"),
      h("Time Out Market", "One roof, most of the city's best kitchens — go before 12:30 to skip queues.", "food"),
      h("Sintra by train", "Palaces in the hills, 40 minutes from Rossio station.", "nature"),
      h("LX Factory", "Independent design studios and bookshops in an old industrial block.", "design"),
    ],
    practical: p(
      "Euro (€)",
      "Portuguese",
      "Type C / F, 230V",
      "Rounding up 5–10% is normal; not expected at counters.",
      "Metro and trams cover the centre; wear shoes for cobbles.",
    ),
    stays: [
      stay("lis-1", "Casa do Miradouro", "budget", "Graça", 118, 4.5, 412, 2, ["Rooftop terrace", "Breakfast included"], FREE_CANCEL),
      stay("lis-2", "Pensão Tejo", "comfort", "Baixa", 176, 4.6, 980, 3, ["Central location", "Air conditioning"], FREE_CANCEL),
      stay("lis-3", "Atelier Alfama", "boutique", "Alfama", 238, 4.8, 264, 4, ["Design interiors", "Kitchenette", "River view"], PARTIAL_CANCEL),
      stay("lis-4", "Palácio Estrela", "luxury", "Estrela", 395, 4.9, 188, 4, ["Spa", "Concierge", "Garden courtyard"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "LIS",
      hubName: "Humberto Delgado Airport",
      flightMinutes: 165,
      carriers: ["TAP Air", "Iberia", "easyJet"],
    },
  },
  {
    id: "kyoto",
    name: "Kyoto",
    country: "Japan",
    region: "East Asia",
    tagline: "Quiet gardens, wooden lanes, precise food",
    description:
      "Japan's old capital rewards slow mornings: temple gardens before the crowds, market breakfasts, and a riverside walk at sunset. Best paired with a rail pass and a few unplanned afternoons.",
    tags: ["culture", "food", "quiet", "design", "walkable", "temples", "nature"],
    bestMonths: ["Mar", "Apr", "Oct", "Nov"],
    timezone: "Asia/Tokyo",
    timezoneLabel: "Japan Standard Time",
    priceBand: "$$$",
    currency: "JPY",
    climateNote: "Distinct seasons: cherry blossom in early April, crisp leaves in late November.",
    highlights: [
      h("Philosopher's Path", "A canal walk that connects temples; quietest before 8am.", "nature"),
      h("Nishiki Market", "Pickles, knives, and standing counters along one narrow street.", "food"),
      h("Fushimi Inari at dawn", "Torii gates without the midday crowd — go early.", "culture"),
      h("Kiyomizu ceramics", "Small studios selling local stoneware near the temple approach.", "design"),
    ],
    practical: p(
      "Yen (¥)",
      "Japanese",
      "Type A, 100V",
      "Not expected; convenience stores are cash-friendly.",
      "City buses and the Karasuma subway line; IC card works everywhere.",
    ),
    stays: [
      stay("kyo-1", "Machiya Kōji", "budget", "Shimogyō", 138, 4.4, 302, 2, ["Guesthouse kitchen", "Bike hire"], FREE_CANCEL),
      stay("kyo-2", "Hotel Sanjō", "comfort", "Nakagyō", 212, 4.7, 764, 3, ["Onsen bath", "Breakfast"], FREE_CANCEL),
      stay("kyo-3", "Ryokan Momiji", "boutique", "Higashiyama", 348, 4.9, 210, 4, ["Tatami suite", "Kaiseki dinner"], PARTIAL_CANCEL),
      stay("kyo-4", "Gion House", "luxury", "Gion", 520, 4.8, 96, 4, ["Private garden", "Tea ceremony"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "KIX",
      hubName: "Kansai International",
      flightMinutes: 690,
      carriers: ["ANA", "JAL", "Emirates"],
      trainMinutes: 165,
      trainCarrier: "JR West Shinkansen",
    },
  },
  {
    id: "oaxaca",
    name: "Oaxaca",
    country: "Mexico",
    region: "North America",
    tagline: "Markets, mezcal, and a slower table",
    description:
      "A highland city of colour and craft, where the food alone justifies the trip. Nearby villages specialise in textiles and pottery, and the coast is a winding six-hour drive away.",
    tags: ["food", "culture", "craft", "warm", "value", "markets", "walkable"],
    bestMonths: ["Feb", "Mar", "Oct", "Nov"],
    timezone: "America/Mexico_City",
    timezoneLabel: "Central Standard Time (Mexico)",
    priceBand: "$$",
    currency: "MXN",
    climateNote: "Dry and warm by day, cool at night; rainy season runs June–September.",
    highlights: [
      h("Mercado 20 de Noviembre", "Tlayudas, tasajo and a smoke-filled hall of comedores.", "food"),
      h("Monte Albán", "Zapotec ruins on a flattened ridge above the valley.", "culture"),
      h("Teotitlán del Valle", "Weaving workshops you can visit by colectivo.", "design"),
      h("Hierve el Agua", "Petrified waterfalls and spring pools; go at opening.", "nature"),
    ],
    practical: p(
      "Mexican peso ($)",
      "Spanish",
      "Type A / B, 127V",
      "10% in restaurants; small change for market stalls.",
      "Walk the centre; colectivos and taxis for villages.",
    ),
    stays: [
      stay("oax-1", "Casa del Zócalo", "budget", "Centro", 84, 4.3, 356, 2, ["Courtyard", "Breakfast"], FREE_CANCEL),
      stay("oax-2", "Posada Xochimilco", "comfort", "Xochimilco", 128, 4.6, 522, 3, ["Roof terrace", "Filtered water"], FREE_CANCEL),
      stay("oax-3", "Casa Textil", "boutique", "Jalatlaco", 196, 4.8, 178, 4, ["Local craft interiors", "Cooking class"], PARTIAL_CANCEL),
      stay("oax-4", "Hacienda San Felipe", "luxury", "San Felipe", 310, 4.9, 84, 4, ["Pool", "Mezcal library"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "OAX",
      hubName: "Oaxaca International",
      flightMinutes: 285,
      carriers: ["Aeroméxico", "Volaris", "American Airlines"],
    },
  },
  {
    id: "reykjavik",
    name: "Reykjavík",
    country: "Iceland",
    region: "Nordic Europe",
    tagline: "Geothermal steam and long northern light",
    description:
      "A small capital that works as a base for waterfalls, lava fields and hot springs. Expensive but unforgettable; rent a car for the south coast and keep plans flexible for weather.",
    tags: ["nature", "cold", "design", "roadtrip", "wellness"],
    bestMonths: ["Jun", "Jul", "Aug", "Sep", "Feb", "Mar"],
    timezone: "Atlantic/Reykjavik",
    timezoneLabel: "Greenwich Mean Time",
    priceBand: "$$$$",
    currency: "ISK",
    climateNote: "Weather changes hourly; windproof layers matter more than an umbrella.",
    highlights: [
      h("Sky Lagoon", "A geothermal pool with an ocean edge, 15 minutes from the centre.", "wellness"),
      h("Golden Circle", "Þingvellir, Geysir and Gullfoss in one long day.", "nature"),
      h("Harbour kitchens", "Langoustine and cod at the old harbour piers.", "food"),
      h("DesignMarch studios", "Small studios and concept stores around Laugavegur.", "design"),
    ],
    practical: p(
      "Icelandic króna (kr)",
      "Icelandic, English widely spoken",
      "Type C / F, 230V",
      "Service is usually included; rounding up is common.",
      "City buses are fine; a car is best for the south coast.",
    ),
    stays: [
      stay("rey-1", "Guesthouse Laugavegur", "budget", "Laugavegur", 152, 4.2, 288, 2, ["Shared kitchen", "Central"], FREE_CANCEL),
      stay("rey-2", "Hotel Faxaflói", "comfort", "Harbour", 236, 4.6, 612, 3, ["Harbour view", "Breakfast"], FREE_CANCEL),
      stay("rey-3", "Studio Grandi", "boutique", "Grandi", 318, 4.7, 164, 4, ["Design interiors", "Sauna"], PARTIAL_CANCEL),
      stay("rey-4", "The Lava Suite", "luxury", "Miðborg", 488, 4.9, 72, 4, ["Private hot tub", "Concierge"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "KEF",
      hubName: "Keflavík International",
      flightMinutes: 195,
      carriers: ["Icelandair", "PLAY", "SAS"],
    },
  },
  {
    id: "marrakesh",
    name: "Marrakesh",
    country: "Morocco",
    region: "North Africa",
    tagline: "Courtyard calm behind a loud medina",
    description:
      "A sensory city of souks, gardens and riad courtyards, with the Atlas mountains close enough for a day trip. Best in spring and autumn; plan midday rests and buy water in bulk.",
    tags: ["markets", "warm", "culture", "food", "desert", "value"],
    bestMonths: ["Mar", "Apr", "May", "Oct", "Nov"],
    timezone: "Africa/Casablanca",
    timezoneLabel: "Western European Time (Morocco)",
    priceBand: "$",
    currency: "MAD",
    climateNote: "Hot and dry in summer; sharp overnight drops in the desert.",
    highlights: [
      h("Jemaa el-Fnaa", "Storytellers and food stalls; liveliest after dark.", "culture"),
      h("Jardin Majorelle", "Cobalt-blue garden and the YSL museum next door.", "design"),
      h("Medina souks", "Leather, lamps and spice alleys — agree prices before you commit.", "markets"),
      h("Atlas day trip", "Imlil and the High Atlas trailheads, two hours out.", "nature"),
    ],
    practical: p(
      "Dirham (MAD)",
      "Arabic, French, Amazigh",
      "Type C / E, 220V",
      "10% in riads and restaurants; not in souks.",
      "Walk or take petit taxis; agree the fare first.",
    ),
    stays: [
      stay("mar-1", "Riad Zitoun", "budget", "Medina", 68, 4.4, 402, 2, ["Courtyard", "Breakfast"], FREE_CANCEL),
      stay("mar-2", "Riad Dar Anika", "comfort", "Medina", 112, 4.7, 688, 3, ["Plunge pool", "Rooftop"], FREE_CANCEL),
      stay("mar-3", "Villa Palmeraie", "boutique", "Palmeraie", 188, 4.8, 216, 4, ["Garden", "Hammam"], PARTIAL_CANCEL),
      stay("mar-4", "Palais Hivernage", "luxury", "Hivernage", 305, 4.9, 130, 4, ["Spa", "Pool", "Butler"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "RAK",
      hubName: "Menara Airport",
      flightMinutes: 240,
      carriers: ["Royal Air Maroc", "Ryanair", "Air France"],
    },
  },
  {
    id: "queenstown",
    name: "Queenstown",
    country: "New Zealand",
    region: "Oceania",
    tagline: "Lake edges, alpine trails, long daylight",
    description:
      "Adventure base on Lake Wakatipu, with wineries and trailheads in every direction. A long haul from most origins — give it at least a week and book transport early.",
    tags: ["nature", "hiking", "adventure", "lakes", "wine", "cold"],
    bestMonths: ["Dec", "Jan", "Feb", "Mar", "Jun", "Jul"],
    timezone: "Pacific/Auckland",
    timezoneLabel: "New Zealand Time",
    priceBand: "$$$",
    currency: "NZD",
    climateNote: "Four true seasons; alpine weather can cancel a hike with little notice.",
    highlights: [
      h("Ben Lomond track", "A steep, exposed climb with a view the whole way.", "hiking"),
      h("Gibbston valley", "Pinot noir tasting rooms along the Kawarau river.", "food"),
      h("Lake Wakatipu", "Swim, paddle or just watch the light change.", "nature"),
      h("Arrowtown", "A gold-rush village and an easy autumn walk.", "culture"),
    ],
    practical: p(
      "New Zealand dollar ($)",
      "English, te reo Māori",
      "Type I, 230V",
      "Not expected; good service is often thanked in person.",
      "Rent a car; buses are limited outside town.",
    ),
    stays: [
      stay("que-1", "Lakeview Lodge", "budget", "Frankton", 142, 4.3, 264, 2, ["Shared kitchen", "Mountain view"], FREE_CANCEL),
      stay("que-2", "Hotel Wakatipu", "comfort", "Town Centre", 224, 4.6, 590, 3, ["Lake view", "Ski storage"], FREE_CANCEL),
      stay("que-3", "Alpine Studio", "boutique", "Sunshine Bay", 298, 4.8, 148, 4, ["Fireplace", "Hot tub"], PARTIAL_CANCEL),
      stay("que-4", "The Ridge House", "luxury", "Kelvin Heights", 455, 4.9, 66, 4, ["Private chef", "Lakefront"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "ZQN",
      hubName: "Queenstown Airport",
      flightMinutes: 780,
      carriers: ["Air New Zealand", "Qantas", "Jetstar"],
    },
  },
  {
    id: "ljubljana",
    name: "Ljubljana",
    country: "Slovenia",
    region: "Central Europe",
    tagline: "Coffee, riverbanks, and a green capital",
    description:
      "Compact, car-free centre with a café culture that rivals Vienna at half the price. Lake Bled and the Julian Alps are easy day trips by bus or train.",
    tags: ["quiet", "nature", "coffee", "value", "walkable", "lakes", "design"],
    bestMonths: ["Apr", "May", "Jun", "Sep", "Oct"],
    timezone: "Europe/Ljubljana",
    timezoneLabel: "Central European Time",
    priceBand: "$",
    currency: "EUR",
    climateNote: "Warm summers, crisp autumns; December brings the festive market.",
    highlights: [
      h("Central market", "Open-air produce under Plečnik's colonnade.", "food"),
      h("Lake Bled", "An island church and a cliffside castle, 55 minutes by bus.", "nature"),
      h("Metelkova", "Former barracks turned studios and music venues.", "nightlife"),
      h("Riverside cafés", "Slow coffee on the Ljubljanica, best mid-morning.", "design"),
    ],
    practical: p(
      "Euro (€)",
      "Slovenian, English widely spoken",
      "Type C / F, 230V",
      "Round up 5–10%; service included in most bills.",
      "The centre is pedestrian; bikes are easy to rent.",
    ),
    stays: [
      stay("lju-1", "Hostel Tromostovje", "budget", "Centre", 62, 4.2, 310, 2, ["Bike hire", "Shared kitchen"], FREE_CANCEL),
      stay("lju-2", "Hotel Ljubljanica", "comfort", "Centre", 124, 4.6, 645, 3, ["River view", "Breakfast"], FREE_CANCEL),
      stay("lju-3", "Atelier Trnovo", "boutique", "Trnovo", 168, 4.7, 172, 4, ["Garden", "Design interiors"], PARTIAL_CANCEL),
      stay("lju-4", "Villa Bled Gate", "luxury", "Rožnik", 262, 4.9, 58, 4, ["Spa", "Garden suite"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "LJU",
      hubName: "Ljubljana Jože Pučnik",
      flightMinutes: 145,
      carriers: ["Lufthansa", "Air Serbia", "easyJet"],
      trainMinutes: 260,
      trainCarrier: "ÖBB Railjet",
    },
  },
  {
    id: "vancouver",
    name: "Vancouver",
    country: "Canada",
    region: "North America",
    tagline: "Rain forest and harbour in one skyline",
    description:
      "Mountains meet salt water: hike in the morning, eat well at night. Reliable transit, a walkable downtown, and ferries to the islands for a slower second half.",
    tags: ["nature", "coastal", "city", "food", "hiking", "rain", "design"],
    bestMonths: ["May", "Jun", "Jul", "Aug", "Sep"],
    timezone: "America/Vancouver",
    timezoneLabel: "Pacific Time",
    priceBand: "$$$",
    currency: "CAD",
    climateNote: "Dry, bright summers; expect rain October through April.",
    highlights: [
      h("Stanley Park seawall", "A flat 9 km loop with mountain views the whole way.", "nature"),
      h("Granville Island", "Public market, ferries and small workshops.", "food"),
      h("Grouse Grind", "A steep, well-marked climb — check conditions first.", "hiking"),
      h("Commercial Drive", "Independent cafés, record shops and bakeries.", "design"),
    ],
    practical: p(
      "Canadian dollar ($)",
      "English, French",
      "Type A / B, 120V",
      "15–20% in restaurants and bars.",
      "SkyTrain from the airport; walk or cycle downtown.",
    ),
    stays: [
      stay("van-1", "Cambie Guesthouse", "budget", "Mount Pleasant", 128, 4.3, 296, 2, ["Shared kitchen", "Laundry"], FREE_CANCEL),
      stay("van-2", "Harbour Hotel Burrard", "comfort", "Coal Harbour", 218, 4.6, 834, 3, ["Harbour view", "Gym"], FREE_CANCEL),
      stay("van-3", "Studio Railtown", "boutique", "Railtown", 276, 4.7, 186, 4, ["Design interiors", "Rooftop"], PARTIAL_CANCEL),
      stay("van-4", "The Point Grey House", "luxury", "Point Grey", 412, 4.9, 74, 4, ["Ocean view", "Concierge"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "YVR",
      hubName: "Vancouver International",
      flightMinutes: 320,
      carriers: ["Air Canada", "WestJet", "Alaska Airlines"],
    },
  },
];

export const findDestinationRecord = (id: string): DestinationRecord | undefined =>
  DESTINATIONS.find((d) => d.id === id);

export const findStaySeed = (id: string): { destination: DestinationRecord; stay: StaySeed } | undefined => {
  for (const destination of DESTINATIONS) {
    const match = destination.stays.find((s) => s.id === id);
    if (match) return { destination, stay: match };
  }
  return undefined;
};

export const TAX_RATE = 0.12;

export function toDestination(record: DestinationRecord): Destination {
  const fromNightly = Math.min(...record.stays.map((s) => s.nightlyRate));
  return {
    id: record.id,
    name: record.name,
    country: record.country,
    region: record.region,
    tagline: record.tagline,
    description: record.description,
    tags: record.tags,
    bestMonths: record.bestMonths,
    timezone: record.timezone,
    timezoneLabel: record.timezoneLabel,
    priceBand: record.priceBand,
    fromNightly,
    currency: record.currency,
    highlights: record.highlights,
    practical: record.practical,
    climateNote: record.climateNote,
  };
}

export function toStayOption(
  destination: DestinationRecord,
  seed: StaySeed,
  ctx: { checkIn: string; checkOut: string; nights: number },
): StayOption {
  return {
    id: seed.id,
    destinationId: destination.id,
    destinationName: destination.name,
    destinationTimezone: destination.timezone,
    name: seed.name,
    style: seed.style,
    neighborhood: seed.neighborhood,
    nightlyRate: seed.nightlyRate,
    currency: destination.currency,
    rating: seed.rating,
    reviewCount: seed.reviewCount,
    maxGuests: seed.maxGuests,
    perks: seed.perks,
    cancellation: seed.cancellation,
    checkIn: ctx.checkIn,
    checkOut: ctx.checkOut,
    nights: ctx.nights,
    cleaningFee: Math.round(seed.nightlyRate * 0.35),
    taxRate: TAX_RATE,
  };
}
