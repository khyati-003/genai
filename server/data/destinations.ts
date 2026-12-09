import type { Destination, Highlight, Practical, StayOption, StayStyle } from "../../shared/types";

/**
 * Demo inventory for the India travel desk.
 *
 * Every place is real and correctly named, but the stays, carriers, ratings
 * and prices are fictional and generated from this catalogue. The UI labels
 * them as demo data everywhere they appear. Add a real provider adapter
 * (server/providers/remote.ts) for live availability.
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
  state: string;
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
    trainFrom?: string;
  };
}

const h = (title: string, blurb: string, category: Highlight["category"]): Highlight => ({
  title,
  blurb,
  category,
});

const p = (
  language: string,
  tipping: string,
  gettingAround: string,
): Practical => ({
  currency: "Indian rupee (₹), INR",
  language,
  plug: "Type C / D, 230V",
  tipping,
  gettingAround,
});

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
const IST = "Asia/Kolkata";
const IST_LABEL = "India Standard Time (IST)";

const AIRLINES = ["IndiGo", "Air India", "Akasa Air"];

export const DESTINATIONS: DestinationRecord[] = [
  {
    id: "jaipur",
    name: "Jaipur",
    country: "India",
    state: "Rajasthan",
    region: "Rajasthan",
    tagline: "Pink streets, hill forts and block-print workshops",
    description:
      "The capital of Rajasthan pairs grand forts with a busy, walkable old city. Plan mornings for monuments and afternoons for bazaars, then eat a late Rajasthani thali.",
    tags: ["culture", "food", "markets", "warm", "forts", "shopping", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Pleasant from October to March; very hot in May and June.",
    highlights: [
      h("Amber Fort", "A hill fort above Maota Lake; go at opening to beat the crowd.", "culture"),
      h("Johari Bazaar", "Jewellery, block prints and juttis in the old city lanes.", "markets"),
      h("Panna Meena ka Kund", "A stepwell with a symmetrical stairway, best in soft morning light.", "design"),
      h("Rajasthani thali", "Dal baati churma, gatte and ker sangri at a family-run restaurant.", "food"),
    ],
    practical: p(
      "Hindi, English widely spoken",
      "10% at restaurants is normal; small change for drivers and guides.",
      "App-based cabs and auto-rickshaws cover the city; the old city is best on foot.",
    ),
    stays: [
      stay("jai-1", "Haveli Aarav", "budget", "Brahmpuri", 1850, 4.4, 318, 2, ["Rooftop terrace", "Breakfast included"], FREE_CANCEL),
      stay("jai-2", "Hotel Jal Mahal View", "comfort", "Amer Road", 3600, 4.6, 742, 3, ["Fort view", "Pool", "Air conditioning"], FREE_CANCEL),
      stay("jai-3", "Baggi House", "boutique", "C-Scheme", 6200, 4.8, 206, 4, ["Heritage rooms", "Courtyard café"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "JAI",
      hubName: "Jaipur International Airport",
      flightMinutes: 55,
      carriers: AIRLINES,
      trainMinutes: 260,
      trainCarrier: "Vande Bharat Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "udaipur",
    name: "Udaipur",
    country: "India",
    state: "Rajasthan",
    region: "Rajasthan",
    tagline: "Lake palaces, quiet ghats and a slow evening",
    description:
      "A calmer Rajasthan city built around Lake Pichola. Sunrise boat rides and rooftop dinners are the main draw, with day trips to Kumbhalgarh and Ranakpur.",
    tags: ["lakes", "romantic", "culture", "quiet", "palaces", "food", "walkable"],
    bestMonths: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Mild and clear from September to March; monsoon fills the lakes in July and August.",
    highlights: [
      h("Lake Pichola at sunrise", "A short boat ride past Jag Mandir before the heat builds.", "nature"),
      h("City Palace", "Layered courtyards and lake views from the upper terraces.", "culture"),
      h("Bagore ki Haveli", "Folk dance and puppetry in a lakeside haveli most evenings.", "culture"),
      h("Rooftop dinner", "Dal baati and laal maas above the ghats, away from the traffic.", "food"),
    ],
    practical: p(
      "Hindi, English widely spoken",
      "10% at restaurants; a small tip for boat staff is common.",
      "The old city is walkable; use autos for the palace and station.",
    ),
    stays: [
      stay("uda-1", "Pagdi Guesthouse", "budget", "Lal Ghat", 2100, 4.3, 264, 2, ["Lake-view roof", "Filtered water"], FREE_CANCEL),
      stay("uda-2", "Haveli Pichola", "comfort", "Ambrai Ghat", 4300, 4.7, 588, 3, ["Lake view", "Breakfast", "Air conditioning"], FREE_CANCEL),
      stay("uda-3", "The Mewar Courtyard", "boutique", "Shavri Ji ka Mandir", 7800, 4.9, 142, 4, ["Heritage suite", "Courtyard pool"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "UDR",
      hubName: "Maharana Pratap Airport",
      flightMinutes: 85,
      carriers: AIRLINES,
      trainMinutes: 700,
      trainCarrier: "Mewar Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "jaisalmer",
    name: "Jaisalmer",
    country: "India",
    state: "Rajasthan",
    region: "Rajasthan",
    tagline: "Sandstone lanes and desert nights",
    description:
      "A living fort above the Thar desert, best explored early and late. Camel safaris and dune camps sit outside town; the havelis are the reason to stay two nights.",
    tags: ["desert", "forts", "culture", "quiet", "markets", "warm"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Cool nights and warm days in winter; avoid May and June.",
    highlights: [
      h("Jaisalmer Fort", "One of the few inhabited forts in India; walk the lanes at dawn.", "culture"),
      h("Patwon ki Haveli", "Five connected merchant houses with fine stone carving.", "design"),
      h("Sam dunes", "Sunset camel ride and a night under clear desert sky.", "nature"),
      h("Kachori breakfast", "Hot kachori and jalebi from a small shop near the fort gate.", "food"),
    ],
    practical: p(
      "Hindi, Marwari, English widely spoken",
      "10% at restaurants; agree camel and jeep fares in advance.",
      "The fort is walkable; hire a jeep for dunes and nearby villages.",
    ),
    stays: [
      stay("jsl-1", "Fort View Guesthouse", "budget", "Kotri", 1600, 4.2, 214, 2, ["Fort view", "Rooftop café"], FREE_CANCEL),
      stay("jsl-2", "Desert Haveli", "comfort", "Gopa Chowk", 3200, 4.6, 468, 3, ["Courtyard", "Breakfast", "AC"], FREE_CANCEL),
      stay("jsl-3", "The Sandstone Suite", "boutique", "Amar Sagar", 5500, 4.8, 118, 4, ["Private terrace", "Dune camp add-on"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "JSA",
      hubName: "Jaisalmer Airport",
      flightMinutes: 95,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
      trainMinutes: 1050,
      trainCarrier: "Delhi–Jaisalmer Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "kochi",
    name: "Kochi",
    country: "India",
    state: "Kerala",
    region: "Kerala",
    tagline: "Harbour history, spice markets and backwater light",
    description:
      "Fort Kochi mixes Portuguese, Dutch and Malayali history in a few walkable streets. Use it as a base for a backwater day and a Kathakali performance.",
    tags: ["coastal", "food", "art", "history", "backwaters", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Warm all year; the June–August monsoon is heavy but short-lived.",
    highlights: [
      h("Fort Kochi walk", "Chinese fishing nets, St Francis Church and Dutch lanes in one loop.", "culture"),
      h("Mattancherry spice market", "Cardamom, pepper and ginger along narrow trading streets.", "markets"),
      h("Backwater day", "A village boat or kayak through the Alappuzha canals.", "nature"),
      h("Kerala sadya", "A banana-leaf lunch with sambar, thoran and payasam.", "food"),
    ],
    practical: p(
      "Malayalam, English widely spoken",
      "10% at restaurants; service is often included.",
      "Ferries link Fort Kochi and Ernakulam; autos are easy to find.",
    ),
    stays: [
      stay("koc-1", "Dutch Lane Homestay", "budget", "Fort Kochi", 2000, 4.4, 292, 2, ["Courtyard", "Breakfast"], FREE_CANCEL),
      stay("koc-2", "Harbour House", "comfort", "Calvathy", 3900, 4.7, 634, 3, ["Sea breeze", "Breakfast", "AC"], FREE_CANCEL),
      stay("koc-3", "Pepper & Teak", "boutique", "Mattancherry", 6400, 4.8, 168, 4, ["Heritage rooms", "Cooking class"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "COK",
      hubName: "Cochin International Airport",
      flightMinutes: 190,
      carriers: AIRLINES,
    },
  },
  {
    id: "munnar",
    name: "Munnar",
    country: "India",
    state: "Kerala",
    region: "Kerala",
    tagline: "Tea hills, cool mornings and long ridge walks",
    description:
      "A hill station in the Western Ghats with tea estates, waterfalls and easy viewpoint drives. Roads are winding, so plan one main stop per half-day.",
    tags: ["hills", "tea", "nature", "quiet", "hiking", "cold", "romantic"],
    bestMonths: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Cool and misty; carry a light jacket even in summer.",
    highlights: [
      h("Tea estate walk", "A guided walk between picking rows and a small factory.", "nature"),
      h("Top Station", "A ridge viewpoint over the valley; go before 9am for clear skies.", "hiking"),
      h("Eravikulam National Park", "A short trail with Nilgiri tahr; book the slot in advance.", "nature"),
      h("Kerala breakfast", "Appam, stew and filter coffee at a local tea shop.", "food"),
    ],
    practical: p(
      "Malayalam, Tamil, English widely spoken",
      "10% at restaurants; small tips for drivers on long hill routes.",
      "Hire a car with a driver; local buses are slow on the hairpins.",
    ),
    stays: [
      stay("mun-1", "Tea Pickers' Lodge", "budget", "Chithirapuram", 2200, 4.3, 188, 2, ["Valley view", "Bonfire"], FREE_CANCEL),
      stay("mun-2", "Ridge View Resort", "comfort", "Pothamedu", 4100, 4.6, 512, 3, ["Heated rooms", "Breakfast", "Garden"], FREE_CANCEL),
      stay("mun-3", "The Planter's Bungalow", "boutique", "Munnar town", 6900, 4.9, 132, 4, ["Colonial bungalow", "Tea tasting"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "COK",
      hubName: "Cochin International Airport (3.5 h drive)",
      flightMinutes: 190,
      carriers: AIRLINES,
    },
  },
  {
    id: "goa",
    name: "Goa",
    country: "India",
    state: "Goa",
    region: "Goa",
    tagline: "Beach shacks, Portuguese lanes and river sunsets",
    description:
      "North Goa is busier and nightlife-led; South Goa is quieter and better for long beach days. Renting a scooter is common but check the licence rules.",
    tags: ["beaches", "coastal", "nightlife", "food", "markets", "warm"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Dry and warm from November to March; heavy rain from June to September.",
    highlights: [
      h("Ashwem beach", "A wide, quieter stretch with shacks above the sand.", "nature"),
      h("Fontainhas walk", "Latin-quarter lanes in Panaji with painted houses and bakeries.", "design"),
      h("Anjuna market", "Wednesday flea market for clothes, craft and snacks.", "markets"),
      h("Goan fish curry", "Kingfish curry rice at a family-run shack, not a beach club.", "food"),
    ],
    practical: p(
      "Konkani, Marathi, English widely spoken",
      "10% at restaurants; check whether service is already added.",
      "Rent a scooter with a valid licence, or use app cabs and local buses.",
    ),
    stays: [
      stay("goa-1", "Casa Anjuna", "budget", "Anjuna", 2400, 4.3, 402, 2, ["Shared pool", "Breakfast"], FREE_CANCEL),
      stay("goa-2", "Mandrem Beach House", "comfort", "Mandrem", 4600, 4.6, 726, 3, ["Beach access", "AC", "Breakfast"], FREE_CANCEL),
      stay("goa-3", "Villa Sal", "boutique", "Assagao", 8500, 4.8, 184, 4, ["Private pool", "Kitchen", "Garden"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "GOI",
      hubName: "Dabolim Airport",
      flightMinutes: 135,
      carriers: AIRLINES,
      trainMinutes: 1320,
      trainCarrier: "Konkan Railway",
      trainFrom: "Mumbai",
    },
  },
  {
    id: "mumbai",
    name: "Mumbai",
    country: "India",
    state: "Maharashtra",
    region: "Maharashtra",
    tagline: "Sea air, local trains and a very late dinner",
    description:
      "A dense, fast city where neighbourhoods matter more than sights. Stay near the sea or a suburban station, and keep travel times generous.",
    tags: ["city", "coastal", "food", "design", "nightlife", "markets"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$$",
    currency: "INR",
    climateNote: "Humid most of the year; the monsoon runs June to September.",
    highlights: [
      h("Marine Drive at dusk", "The curved seafront is best just before sunset.", "nature"),
      h("Kala Ghoda", "Galleries, colaba cafés and the Jahangir Art Gallery.", "design"),
      h("Bandra street food", "Vada pav, chaat and ice cream on a single evening walk.", "food"),
      h("Elephanta ferry", "A short boat ride to rock-cut caves; check the ferry schedule.", "culture"),
    ],
    practical: p(
      "Marathi, Hindi, English widely spoken",
      "10% at restaurants; many bills add a service charge.",
      "Local trains are fastest at peak times; use app cabs after 10pm.",
    ),
    stays: [
      stay("mum-1", "Colaba Guesthouse", "budget", "Colaba", 2800, 4.2, 356, 2, ["Central location", "Breakfast"], FREE_CANCEL),
      stay("mum-2", "Bandra Sea View", "comfort", "Bandra West", 5400, 4.5, 688, 3, ["Sea view", "Gym", "AC"], FREE_CANCEL),
      stay("mum-3", "The Kala Studio", "boutique", "Kala Ghoda", 9200, 4.8, 154, 4, ["Design interiors", "Rooftop"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "BOM",
      hubName: "Chhatrapati Shivaji Maharaj International Airport",
      flightMinutes: 130,
      carriers: AIRLINES,
      trainMinutes: 940,
      trainCarrier: "Rajdhani Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "delhi",
    name: "Delhi",
    country: "India",
    state: "Delhi (NCT)",
    region: "Delhi (NCT)",
    tagline: "Mughal monuments, wide roads and the best chaat",
    description:
      "New Delhi is spread out and green; Old Delhi is dense and best explored on foot. Use the Metro to skip traffic and plan one cluster of sights per day.",
    tags: ["culture", "food", "history", "markets", "city"],
    bestMonths: ["Oct", "Nov", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Hot in May and June; cool and clear from October to February. Winter air can be poor.",
    highlights: [
      h("Humayun's Tomb", "The garden tomb that inspired the Taj; quiet at opening.", "culture"),
      h("Old Delhi food walk", "Paranthe Wali Gali, kebabs and jalebi in Chandni Chowk.", "food"),
      h("Lodhi Art District", "Open-air murals between Lodhi Colony blocks.", "design"),
      h("Qutub Minar", "An easy afternoon stop with the Iron Pillar in the same complex.", "culture"),
    ],
    practical: p(
      "Hindi, English widely spoken",
      "10% at restaurants; tip drivers in cash.",
      "The Metro is the fastest way around; use pre-paid autos from stations.",
    ),
    stays: [
      stay("del-1", "Paharganj Pad", "budget", "Paharganj", 2300, 4.1, 412, 2, ["Metro nearby", "Rooftop"], FREE_CANCEL),
      stay("del-2", "Lodhi Garden Hotel", "comfort", "Lodhi Colony", 4500, 4.6, 706, 3, ["Garden view", "Breakfast", "AC"], FREE_CANCEL),
      stay("del-3", "The Lutyens House", "boutique", "Khan Market", 7600, 4.8, 226, 4, ["Heritage rooms", "Library"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "DEL",
      hubName: "Indira Gandhi International Airport",
      flightMinutes: 75,
      carriers: AIRLINES,
      trainMinutes: 940,
      trainCarrier: "Rajdhani Express",
      trainFrom: "Mumbai",
    },
  },
  {
    id: "agra",
    name: "Agra",
    country: "India",
    state: "Uttar Pradesh",
    region: "Uttar Pradesh",
    tagline: "The Taj at sunrise and Mughal stone up close",
    description:
      "Most visitors come for one monument, but Agra Fort and Fatehpur Sikri justify a full day. Stay near the Taj to reach the east gate early.",
    tags: ["history", "culture", "monuments", "food", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Cool mornings in winter; very hot from April to June.",
    highlights: [
      h("Taj Mahal at sunrise", "Enter by the east gate when it opens; tickets are timed online.", "culture"),
      h("Agra Fort", "Red sandstone courtyards with a view back to the Taj.", "history"),
      h("Mehtab Bagh", "A riverbank garden for the sunset view of the Taj.", "nature"),
      h("Petha and bedai", "Agra's sweet petha and a hot breakfast of bedai with aloo.", "food"),
    ],
    practical: p(
      "Hindi, English widely spoken",
      "10% at restaurants; guides are paid separately.",
      "Use a pre-paid taxi or auto; the Taj zone bans most private cars.",
    ),
    stays: [
      stay("agr-1", "Taj Ganj Guesthouse", "budget", "Taj Ganj", 1700, 4.2, 246, 2, ["Rooftop Taj view", "Breakfast"], FREE_CANCEL),
      stay("agr-2", "Mughal Garden Hotel", "comfort", "Fatehabad Road", 3300, 4.5, 518, 3, ["Pool", "Breakfast", "AC"], FREE_CANCEL),
      stay("agr-3", "The Marble Courtyard", "boutique", "Taj East Gate", 5400, 4.7, 128, 4, ["Taj view", "Heritage rooms"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "AGR",
      hubName: "Agra Airport",
      flightMinutes: 40,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
      trainMinutes: 120,
      trainCarrier: "Gatimaan Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "varanasi",
    name: "Varanasi",
    country: "India",
    state: "Uttar Pradesh",
    region: "Uttar Pradesh",
    tagline: "Ghats at dawn and a city that never quite sleeps",
    description:
      "The oldest living city on the Ganges is intense and rewarding. Walk the ghats early, take a boat at sunrise, and keep afternoons slow.",
    tags: ["spiritual", "culture", "history", "food", "markets", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Pleasant in winter; hot and humid before the monsoon.",
    highlights: [
      h("Sunrise boat", "Row past the ghats as the city wakes; agree the fare first.", "culture"),
      h("Kashi Vishwanath corridor", "A rebuilt approach to the temple; security checks apply.", "spiritual"),
      h("Sarnath", "Buddhist stupas and a museum a short drive from the city.", "history"),
      h("Kachori sabzi", "A Varanasi breakfast staple, best before 9am.", "food"),
    ],
    practical: p(
      "Hindi, Bhojpuri, English widely spoken",
      "10% at restaurants; small tips for boatmen and guides.",
      "The old city is walkable but narrow; use autos to reach the ghats.",
    ),
    stays: [
      stay("var-1", "Ghat Side Guesthouse", "budget", "Assi Ghat", 1500, 4.3, 328, 2, ["River view", "Rooftop"], FREE_CANCEL),
      stay("var-2", "Ganga Heritage", "comfort", "Dashashwamedh", 2900, 4.6, 596, 3, ["River view", "Breakfast", "AC"], FREE_CANCEL),
      stay("var-3", "The Silk Route Haveli", "boutique", "Bengali Tola", 4800, 4.8, 142, 4, ["Courtyard", "Heritage rooms"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "VNS",
      hubName: "Lal Bahadur Shastri Airport",
      flightMinutes: 80,
      carriers: AIRLINES,
      trainMinutes: 480,
      trainCarrier: "Vande Bharat Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "rishikesh",
    name: "Rishikesh",
    country: "India",
    state: "Uttarakhand",
    region: "Uttarakhand",
    tagline: "River bends, yoga halls and quiet forest roads",
    description:
      "A base for rafting, yoga and short Himalayan walks. Tapovan and Laxman Jhula are the busiest areas; cross the river for calmer stays.",
    tags: ["wellness", "nature", "hiking", "spiritual", "quiet", "adventure"],
    bestMonths: ["Sep", "Oct", "Nov", "Feb", "Mar", "Apr"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Cool mornings and warm days; the monsoon brings heavy rain and closed rafting.",
    highlights: [
      h("Ganga Aarti", "An evening ceremony at Triveni Ghat or Parmarth Niketan.", "spiritual"),
      h("White-water rafting", "A half-day run from Shivpuri; check operator safety records.", "adventure"),
      h("Neer Garh waterfall", "A short forest walk to a small pool, best before noon.", "nature"),
      h("Satvik thali", "Simple dal, rice and vegetables at a riverside café.", "food"),
    ],
    practical: p(
      "Hindi, English widely spoken",
      "10% at cafés; many are cash-only.",
      "Walk across the bridges; shared autos and taxis cover the highway.",
    ),
    stays: [
      stay("ris-1", "River Camp Tapovan", "budget", "Tapovan", 1400, 4.3, 276, 2, ["River view", "Café"], FREE_CANCEL),
      stay("ris-2", "Himalayan Retreat", "comfort", "Laxman Jhula", 2700, 4.6, 438, 3, ["Garden", "Breakfast", "Yoga hall"], FREE_CANCEL),
      stay("ris-3", "The Ganga House", "boutique", "Shivpuri", 4600, 4.8, 116, 4, ["Private deck", "River access"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "DED",
      hubName: "Dehradun (Jolly Grant) Airport",
      flightMinutes: 55,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
      trainMinutes: 330,
      trainCarrier: "Jan Shatabdi",
      trainFrom: "Delhi",
    },
  },
  {
    id: "manali",
    name: "Manali",
    country: "India",
    state: "Himachal Pradesh",
    region: "Himachal Pradesh",
    tagline: "Deodar forests, cold rivers and high passes",
    description:
      "The town is busy, but Old Manali and the side valleys are calm. Use it for short treks and day drives to Solang and Naggar, and keep a buffer for weather.",
    tags: ["mountains", "hiking", "nature", "cold", "adventure", "quiet"],
    bestMonths: ["Mar", "Apr", "May", "Jun", "Oct", "Nov"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Cold nights year-round; snow on the passes from December to February.",
    highlights: [
      h("Old Manali walk", "Cafés and orchards above the Manalsu river.", "nature"),
      h("Naggar Castle", "A wooden castle with valley views and a small art gallery.", "culture"),
      h("Solang valley", "A short drive for paragliding or a snow walk in winter.", "adventure"),
      h("Siddu", "A steamed Himachali bread with ghee and walnut chutney.", "food"),
    ],
    practical: p(
      "Hindi, Pahari, English widely spoken",
      "10% at cafés; cash is useful in the valleys.",
      "Hire a local taxi for day trips; the town centre is walkable.",
    ),
    stays: [
      stay("man-1", "Old Manali Hostel", "budget", "Old Manali", 1800, 4.3, 302, 2, ["Mountain view", "Café"], FREE_CANCEL),
      stay("man-2", "Deodar Lodge", "comfort", "Hadimba Road", 3400, 4.6, 486, 3, ["Heating", "Breakfast", "Garden"], FREE_CANCEL),
      stay("man-3", "The Orchard House", "boutique", "Naggar", 5600, 4.8, 124, 4, ["Valley view", "Fireplace"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "KUU",
      hubName: "Kullu–Manali (Bhuntar) Airport",
      flightMinutes: 80,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "leh",
    name: "Leh",
    country: "India",
    state: "Ladakh",
    region: "Ladakh",
    tagline: "High desert, monasteries and very clear skies",
    description:
      "At 3,500 m, the first day is for rest. Acclimatise before any pass or high lake, drink water, and check permit rules for restricted areas.",
    tags: ["mountains", "cold", "adventure", "culture", "quiet", "desert"],
    bestMonths: ["Jun", "Jul", "Aug", "Sep"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Strong sun and cold nights; passes close with early snow.",
    highlights: [
      h("Leh Palace and Shanti Stupa", "A short climb for a wide view over the valley.", "culture"),
      h("Thiksey Monastery", "Morning prayers and layered white buildings above the plain.", "spiritual"),
      h("Nubra Valley", "Sand dunes and double-humped camels beyond Khardung La.", "adventure"),
      h("Ladakhi thukpa", "A hot noodle soup, good after a cold morning.", "food"),
    ],
    practical: p(
      "Ladakhi, Hindi, English widely spoken",
      "10% at restaurants; tips for drivers on long days are common.",
      "Hire a local driver; acclimatise for 24–48 hours before long drives.",
    ),
    stays: [
      stay("leh-1", "Changspa Guesthouse", "budget", "Changspa", 1900, 4.4, 218, 2, ["Garden", "Hot water"], FREE_CANCEL),
      stay("leh-2", "Ladakh Sarai", "comfort", "Spituk Road", 3600, 4.7, 364, 3, ["Mountain view", "Breakfast", "Heating"], FREE_CANCEL),
      stay("leh-3", "The Mud House", "boutique", "Nubra", 6000, 4.8, 96, 4, ["Village stay", "Home-cooked meals"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "IXL",
      hubName: "Kushok Bakula Rimpochee Airport",
      flightMinutes: 85,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "hampi",
    name: "Hampi",
    country: "India",
    state: "Karnataka",
    region: "Karnataka",
    tagline: "Boulder fields and a vanished empire",
    description:
      "The Vijayanagara ruins spread across a rocky landscape. Hire a bicycle or a local guide, start early, and stay on the Hampi or Anegundi side.",
    tags: ["history", "culture", "nature", "quiet", "hiking", "ruins"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Hot and dry from March to May; pleasant in winter.",
    highlights: [
      h("Virupaksha Temple", "A working temple at the centre of the old capital.", "culture"),
      h("Vittala Temple", "The stone chariot and musical pillars in one compound.", "history"),
      h("Matanga Hill", "A short, steep climb for sunrise over the ruins.", "hiking"),
      h("Anegundi breakfast", "Idli and filter coffee across the river, away from the crowds.", "food"),
    ],
    practical: p(
      "Kannada, Hindi, English widely spoken",
      "10% at cafés; many places are cash-only.",
      "Cycle or use a scooter; the ruins are too spread out to walk in one day.",
    ),
    stays: [
      stay("ham-1", "Hampi Boulders", "budget", "Hampi Bazaar", 1300, 4.2, 196, 2, ["Rooftop", "Bike hire"], FREE_CANCEL),
      stay("ham-2", "River Stone Lodge", "comfort", "Anegundi", 2600, 4.6, 302, 3, ["River view", "Breakfast", "Garden"], FREE_CANCEL),
      stay("ham-3", "The Vijayanagara House", "boutique", "Kamalapur", 4200, 4.7, 84, 4, ["Heritage style", "Pool"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "HBX",
      hubName: "Hubballi Airport (3 h drive)",
      flightMinutes: 150,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "amritsar",
    name: "Amritsar",
    country: "India",
    state: "Punjab",
    region: "Punjab",
    tagline: "The Golden Temple, langar and a very good breakfast",
    description:
      "A compact city centred on the Golden Temple. Visit at dawn and again at night, then cross to the Partition Museum and Jallianwala Bagh.",
    tags: ["spiritual", "food", "culture", "history", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Cold mornings in winter; hot from April to June.",
    highlights: [
      h("Golden Temple at dawn", "The shrine is calm before 7am; cover your head and remove shoes.", "spiritual"),
      h("Langar kitchen", "A free community meal served to thousands each day.", "culture"),
      h("Wagah border ceremony", "An evening flag ceremony; arrive early for a seat.", "culture"),
      h("Amritsari kulcha", "Stuffed kulcha with chole and a glass of lassi.", "food"),
    ],
    practical: p(
      "Punjabi, Hindi, English widely spoken",
      "10% at restaurants; many langar meals are free.",
      "Autos and app cabs are cheap; the temple area is walkable.",
    ),
    stays: [
      stay("amr-1", "Temple View Guesthouse", "budget", "Hall Bazaar", 1600, 4.4, 286, 2, ["Temple view", "Breakfast"], FREE_CANCEL),
      stay("amr-2", "Punjab Heritage Hotel", "comfort", "Ranjit Avenue", 3100, 4.6, 452, 3, ["Breakfast", "AC", "Parking"], FREE_CANCEL),
      stay("amr-3", "The Sarai", "boutique", "Lawrence Road", 5000, 4.8, 112, 4, ["Courtyard", "Local food tour"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "ATQ",
      hubName: "Sri Guru Ram Dass Jee International Airport",
      flightMinutes: 70,
      carriers: AIRLINES,
      trainMinutes: 360,
      trainCarrier: "Vande Bharat Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "kolkata",
    name: "Kolkata",
    country: "India",
    state: "West Bengal",
    region: "West Bengal",
    tagline: "Trams, bookshops and a long adda over tea",
    description:
      "A slow, literary city with cheap transport and excellent food. Stay in central or south Kolkata and use the Metro to cross the city.",
    tags: ["culture", "food", "markets", "city", "art", "value"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Humid summers; pleasant and dry from November to February.",
    highlights: [
      h("College Street", "Book stalls and coffee at the Indian Coffee House.", "culture"),
      h("Kumartuli", "Clay idol workshops before Durga Puja.", "art"),
      h("New Market", "A covered market for spices, fabric and snacks.", "markets"),
      h("Kathi roll", "A Kolkata roll from a trusted old shop, eaten hot.", "food"),
    ],
    practical: p(
      "Bengali, Hindi, English widely spoken",
      "10% at restaurants; taxi drivers expect small change.",
      "Metro is fastest; yellow taxis and app cabs are easy to find.",
    ),
    stays: [
      stay("kol-1", "Sudder Street Guesthouse", "budget", "Sudder Street", 2000, 4.2, 324, 2, ["Central", "Breakfast"], FREE_CANCEL),
      stay("kol-2", "Ballygunge Residency", "comfort", "Ballygunge", 3800, 4.6, 562, 3, ["Breakfast", "AC", "Gym"], FREE_CANCEL),
      stay("kol-3", "The Rajbari Rooms", "boutique", "Elgin", 6200, 4.8, 138, 4, ["Heritage building", "Library"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "CCU",
      hubName: "Netaji Subhas Chandra Bose International Airport",
      flightMinutes: 135,
      carriers: AIRLINES,
      trainMinutes: 1020,
      trainCarrier: "Rajdhani Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "madurai",
    name: "Madurai",
    country: "India",
    state: "Tamil Nadu",
    region: "Tamil Nadu",
    tagline: "Temple towers, flower markets and filter coffee",
    description:
      "An old temple city with a busy, compact centre. Visit the Meenakshi temple early, then eat a banana-leaf meal and walk the riverbank.",
    tags: ["spiritual", "culture", "food", "markets", "history", "walkable"],
    bestMonths: ["Oct", "Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Hot and dry; the monsoon is light compared with the coast.",
    highlights: [
      h("Meenakshi Amman Temple", "Thousand-pillar hall and painted gopurams; go early.", "spiritual"),
      h("Flower market", "Jasmine and marigold stalls before sunrise.", "markets"),
      h("Thirumalai Nayakkar Mahal", "A 17th-century palace with a tall pillared hall.", "history"),
      h("Jigarthanda", "A cold almond and sarsaparilla drink from a local stall.", "food"),
    ],
    practical: p(
      "Tamil, English widely spoken",
      "10% at restaurants; many eateries are cash-only.",
      "Autos are cheap; the temple area is walkable but busy.",
    ),
    stays: [
      stay("mad-1", "Temple Gate Lodge", "budget", "East Chitrai Street", 1400, 4.2, 208, 2, ["Temple nearby", "Breakfast"], FREE_CANCEL),
      stay("mad-2", "Vaigai Comforts", "comfort", "Periyar Nagar", 2800, 4.5, 386, 3, ["AC", "Breakfast", "Parking"], FREE_CANCEL),
      stay("mad-3", "The Jasmine House", "boutique", "Town Hall Road", 4600, 4.7, 96, 4, ["Courtyard", "Filter coffee"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "IXM",
      hubName: "Madurai International Airport",
      flightMinutes: 180,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "puducherry",
    name: "Puducherry",
    country: "India",
    state: "Puducherry",
    region: "Puducherry",
    tagline: "French-quarter lanes and a slow sea wall",
    description:
      "A small coastal union territory with a walkable grid. Rent a cycle, eat well, and take a short drive to Auroville if you want a quiet afternoon.",
    tags: ["coastal", "quiet", "food", "walkable", "design", "beaches"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb", "Mar"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Warm and humid; the northeast monsoon brings rain in October and November.",
    highlights: [
      h("White Town walk", "Villas, shutters and old street names near the promenade.", "design"),
      h("Promenade at sunrise", "A sea wall walk before the heat and traffic.", "nature"),
      h("Auroville", "A planned township with a wide, quiet centre; check visiting hours.", "culture"),
      h("French-Tamil breakfast", "A croissant and filter coffee in the same morning.", "food"),
    ],
    practical: p(
      "Tamil, French, English widely spoken",
      "10% at cafés; service may be included.",
      "Cycle or walk in White Town; hire a scooter for Auroville.",
    ),
    stays: [
      stay("pud-1", "Sea Wall Guesthouse", "budget", "White Town", 2100, 4.4, 264, 2, ["Sea breeze", "Breakfast"], FREE_CANCEL),
      stay("pud-2", "Maison Bleue", "comfort", "Heritage Quarter", 3900, 4.7, 438, 3, ["Courtyard", "Breakfast", "AC"], FREE_CANCEL),
      stay("pud-3", "The Villa Rosa", "boutique", "Promenade", 6500, 4.8, 118, 4, ["Private terrace", "Pool"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "PNY",
      hubName: "Puducherry Airport",
      flightMinutes: 65,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "ahmedabad",
    name: "Ahmedabad",
    country: "India",
    state: "Gujarat",
    region: "Gujarat",
    tagline: "Pol lanes, stepwells and a serious street-food scene",
    description:
      "A hot, busy city with excellent design and food. The old pols are best on a guided walk; the Adalaj stepwell and Gandhi's ashram are easy half-day trips.",
    tags: ["culture", "food", "markets", "design", "walkable", "history"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Very hot from April to June; pleasant from November to February.",
    highlights: [
      h("Old city pol walk", "Shared housing lanes with carved wooden facades.", "culture"),
      h("Adalaj stepwell", "Five storeys of carved stone, 30 minutes from the city.", "design"),
      h("Manek Chowk", "A jewellery market by day and a street-food square at night.", "markets"),
      h("Gujarati thali", "Unlimited thali with rotli, shaak and shrikhand.", "food"),
    ],
    practical: p(
      "Gujarati, Hindi, English widely spoken",
      "10% at restaurants; many are vegetarian.",
      "BRTS buses and app cabs work well; the old city is walkable.",
    ),
    stays: [
      stay("ahm-1", "Pol House Rooms", "budget", "Khadia", 1800, 4.3, 236, 2, ["Heritage lane", "Breakfast"], FREE_CANCEL),
      stay("ahm-2", "Sabarmati Comforts", "comfort", "Ashram Road", 3500, 4.6, 494, 3, ["River view", "Breakfast", "AC"], FREE_CANCEL),
      stay("ahm-3", "The Stepwell Studio", "boutique", "Bodakdev", 5600, 4.7, 108, 4, ["Design interiors", "Pool"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "AMD",
      hubName: "Sardar Vallabhbhai Patel International Airport",
      flightMinutes: 95,
      carriers: AIRLINES,
      trainMinutes: 720,
      trainCarrier: "Rajdhani Express",
      trainFrom: "Mumbai",
    },
  },
  {
    id: "srinagar",
    name: "Srinagar",
    country: "India",
    state: "Jammu and Kashmir",
    region: "Jammu and Kashmir",
    tagline: "Lake houseboats, chinar trees and mountain air",
    description:
      "Dal Lake and the old city are the heart of a Kashmir trip. Check local advice before travel, and keep a day free for weather and road closures.",
    tags: ["lakes", "mountains", "culture", "food", "cold", "quiet"],
    bestMonths: ["Apr", "May", "Jun", "Sep", "Oct"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Cold winters with snow; pleasant from April to June and September to October.",
    highlights: [
      h("Dal Lake shikara", "A slow boat ride at sunrise past floating gardens.", "nature"),
      h("Old city walk", "Wooden mosques and crafts workshops around Jamia Masjid.", "culture"),
      h("Mughal gardens", "Nishat and Shalimar bagh along the lake's edge.", "nature"),
      h("Kashmiri wazwan", "A shared rice and lamb meal, best ordered for a group.", "food"),
    ],
    practical: p(
      "Kashmiri, Urdu, English widely spoken",
      "10% at restaurants; agree houseboat and shikara rates first.",
      "Use a local driver; houseboats include a shikara transfer.",
    ),
    stays: [
      stay("sri-1", "Dal View Guesthouse", "budget", "Rajbagh", 2200, 4.3, 186, 2, ["Lake view", "Breakfast"], FREE_CANCEL),
      stay("sri-2", "Chinar Heritage", "comfort", "Boulevard Road", 4200, 4.6, 342, 3, ["Garden", "Heating", "Breakfast"], FREE_CANCEL),
      stay("sri-3", "Houseboat Zaffron", "luxury", "Dal Lake", 7000, 4.8, 128, 4, ["Houseboat", "Shikara ride", "Kashmiri meals"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "SXR",
      hubName: "Sheikh ul-Alam International Airport",
      flightMinutes: 95,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "gangtok",
    name: "Gangtok",
    country: "India",
    state: "Sikkim",
    region: "Sikkim",
    tagline: "Mountain monasteries and a clean, steep town",
    description:
      "A compact hill capital with wide valley views. Use it as a base for Tsomgo Lake and Rumtek, and check permit rules for north Sikkim.",
    tags: ["mountains", "nature", "spiritual", "quiet", "hiking", "cold"],
    bestMonths: ["Mar", "Apr", "May", "Oct", "Nov"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Cool and wet; the monsoon brings landslides on hill roads.",
    highlights: [
      h("Rumtek Monastery", "A large monastery with morning chanting, 30 minutes out.", "spiritual"),
      h("Tsomgo Lake", "A high lake on the Nathu La road; carry warm layers.", "nature"),
      h("MG Marg", "A car-free main street for an evening walk.", "culture"),
      h("Sikkimese thukpa", "A warm noodle soup on a cool evening.", "food"),
    ],
    practical: p(
      "Nepali, Sikkimese, Hindi, English widely spoken",
      "10% at restaurants; cash is useful in the hills.",
      "Shared jeeps and local taxis; the centre is steep but walkable.",
    ),
    stays: [
      stay("gan-1", "MG Marg Lodge", "budget", "MG Marg", 1700, 4.3, 198, 2, ["Central", "Breakfast"], FREE_CANCEL),
      stay("gan-2", "Valley View Hotel", "comfort", "Development Area", 3300, 4.6, 386, 3, ["Valley view", "Heating", "Breakfast"], FREE_CANCEL),
      stay("gan-3", "The Monastery House", "boutique", "Rumtek Road", 5400, 4.8, 92, 4, ["Garden", "Mountain view"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "IXB",
      hubName: "Bagdogra Airport (4 h drive)",
      flightMinutes: 150,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "shillong",
    name: "Shillong",
    country: "India",
    state: "Meghalaya",
    region: "Meghalaya",
    tagline: "Pine hills, live music and very wet waterfalls",
    description:
      "A hill town with a strong music scene and easy access to waterfalls and living-root bridges. Expect rain and winding roads in the monsoon.",
    tags: ["hills", "nature", "music", "quiet", "hiking", "rain"],
    bestMonths: ["Oct", "Nov", "Mar", "Apr", "May"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "One of the wettest places on earth in summer; carry a rain jacket.",
    highlights: [
      h("Umiam Lake", "A wide reservoir on the Guwahati road, good at sunset.", "nature"),
      h("Laitlum Canyons", "A ridge walk with a long valley view.", "hiking"),
      h("Mawlynnong", "A clean village and living-root bridge day trip.", "culture"),
      h("Jadoh", "Rice cooked with meat, a Khasi staple.", "food"),
    ],
    practical: p(
      "Khasi, English widely spoken",
      "10% at cafés; many places are cash-only.",
      "Hire a taxi for day trips; the town centre is walkable.",
    ),
    stays: [
      stay("shi-1", "Police Bazar Rooms", "budget", "Police Bazar", 1800, 4.2, 212, 2, ["Central", "Breakfast"], FREE_CANCEL),
      stay("shi-2", "Pine Hill Resort", "comfort", "Laitumkhrah", 3400, 4.6, 364, 3, ["Garden", "Heating", "Breakfast"], FREE_CANCEL),
      stay("shi-3", "The Cloud Cottage", "boutique", "Nongthymmai", 5500, 4.8, 104, 4, ["Valley view", "Fireplace"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "SHL",
      hubName: "Umroi Airport",
      flightMinutes: 165,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
    },
  },
  {
    id: "puri",
    name: "Puri",
    country: "India",
    state: "Odisha",
    region: "Odisha",
    tagline: "Beach mornings and the Jagannath temple",
    description:
      "A temple town with a long beach and a busy pilgrim centre. Konark's sun temple is an easy half-day trip; the beach is best in the early morning.",
    tags: ["spiritual", "beaches", "culture", "food", "history"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$",
    currency: "INR",
    climateNote: "Hot and humid; cyclone season runs October to December.",
    highlights: [
      h("Jagannath Temple", "A major pilgrimage site; non-Hindus view from outside.", "spiritual"),
      h("Puri beach", "A wide, open beach best at sunrise.", "nature"),
      h("Konark Sun Temple", "Stone chariot wheels and carved walls, 35 km away.", "history"),
      h("Odia thali", "Rice, dalma and a simple fish curry on a banana leaf.", "food"),
    ],
    practical: p(
      "Odia, Hindi, English widely spoken",
      "10% at restaurants; many eateries are cash-only.",
      "Autos and local taxis; the temple area is walkable.",
    ),
    stays: [
      stay("pur-1", "Beach Road Lodge", "budget", "Sea Beach Road", 1400, 4.2, 184, 2, ["Beach nearby", "Breakfast"], FREE_CANCEL),
      stay("pur-2", "Jagannath Comforts", "comfort", "Grand Road", 2800, 4.5, 396, 3, ["AC", "Breakfast", "Parking"], FREE_CANCEL),
      stay("pur-3", "The Konark House", "boutique", "Chakratirtha Road", 4500, 4.7, 86, 4, ["Sea view", "Pool"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "BBI",
      hubName: "Biju Patnaik International Airport (1 h drive)",
      flightMinutes: 110,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
      trainMinutes: 1680,
      trainCarrier: "Purushottam Express",
      trainFrom: "Delhi",
    },
  },
  {
    id: "port-blair",
    name: "Port Blair",
    country: "India",
    state: "Andaman and Nicobar Islands",
    region: "Andaman and Nicobar Islands",
    tagline: "Island ferries, coral water and slow days",
    description:
      "The gateway to the Andamans. Ferries to Havelock and Neil need advance booking, and the monsoon can cancel sailings, so keep a buffer day.",
    tags: ["islands", "beaches", "nature", "coastal", "water", "quiet"],
    bestMonths: ["Nov", "Dec", "Jan", "Feb", "Mar", "Apr"],
    timezone: IST,
    timezoneLabel: IST_LABEL,
    priceBand: "$$",
    currency: "INR",
    climateNote: "Warm and humid; the monsoon runs May to September.",
    highlights: [
      h("Cellular Jail", "A sobering colonial prison with a sound-and-light show.", "history"),
      h("Havelock ferry", "A morning sailing to Radhanagar beach; book ahead.", "nature"),
      h("North Bay snorkelling", "Shallow coral and fish on a half-day boat trip.", "adventure"),
      h("Fresh seafood", "Grilled fish at a small harbour-side shack.", "food"),
    ],
    practical: p(
      "Hindi, Bengali, Tamil, English widely spoken",
      "10% at restaurants; carry cash for island ferries.",
      "Use the government ferry or a licensed private operator; book early.",
    ),
    stays: [
      stay("pbl-1", "Aberdeen Guesthouse", "budget", "Aberdeen Bazaar", 2300, 4.3, 176, 2, ["Central", "Breakfast"], FREE_CANCEL),
      stay("pbl-2", "Coral Bay Resort", "comfort", "Havelock Island", 4400, 4.7, 328, 3, ["Beach access", "Breakfast", "AC"], FREE_CANCEL),
      stay("pbl-3", "The Blue Lagoon Villa", "boutique", "Neil Island", 7200, 4.8, 94, 4, ["Private deck", "Snorkelling"], PARTIAL_CANCEL),
    ],
    transport: {
      hub: "IXZ",
      hubName: "Veer Savarkar International Airport",
      flightMinutes: 240,
      carriers: ["IndiGo", "Air India", "SpiceJet"],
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

/** GST-style demo tax rate applied to stay totals. */
export const TAX_RATE = 0.12;

export function toDestination(record: DestinationRecord): Destination {
  const fromNightly = Math.min(...record.stays.map((s) => s.nightlyRate));
  return {
    id: record.id,
    name: record.name,
    country: record.country,
    state: record.state,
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
    cleaningFee: Math.round(seed.nightlyRate * 0.12),
    taxRate: TAX_RATE,
  };
}
