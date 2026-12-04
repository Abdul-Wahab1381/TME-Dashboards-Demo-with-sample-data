/* The made-up school group used by every sample dashboard. */
import { rng, randInt } from "./core";

export const BRANDS = ["Evergreen Schools", "Horizon Academy", "Crescent Junior"] as const;
export const REGIONS = ["North", "Central", "South"] as const;

export type Campus = {
  id: number;
  name: string;
  brand: (typeof BRANDS)[number];
  region: (typeof REGIONS)[number];
  province: string;
  city: string;
  /** Typical enrolment today. */
  base: number;
  /** Seats; 0 = no capacity record. */
  capacity: number;
  /** Yearly growth of enrolment (can be negative). */
  growth: number;
};

type Seed = [string, string, string, (typeof REGIONS)[number], string, (typeof BRANDS)[number]];
const SEEDS: Seed[] = [
  ["Gulberg", "Lahore", "Punjab", "Central", "", "Horizon Academy"],
  ["DHA Phase 5", "Lahore", "Punjab", "Central", "", "Horizon Academy"],
  ["Johar Town", "Lahore", "Punjab", "Central", "", "Evergreen Schools"],
  ["Model Town", "Lahore", "Punjab", "Central", "", "Evergreen Schools"],
  ["Bahria Town", "Lahore", "Punjab", "Central", "", "Crescent Junior"],
  ["Wapda Town", "Lahore", "Punjab", "Central", "", "Crescent Junior"],
  ["Peoples Colony", "Faisalabad", "Punjab", "Central", "", "Evergreen Schools"],
  ["Madina Town", "Faisalabad", "Punjab", "Central", "", "Crescent Junior"],
  ["Cantt", "Multan", "Punjab", "South", "", "Evergreen Schools"],
  ["Gulgasht", "Multan", "Punjab", "South", "", "Crescent Junior"],
  ["Satellite Town", "Gujranwala", "Punjab", "North", "", "Evergreen Schools"],
  ["Sialkot Cantt", "Sialkot", "Punjab", "North", "", "Evergreen Schools"],
  ["F-7", "Islamabad", "Islamabad Capital Territory", "North", "", "Horizon Academy"],
  ["G-11", "Islamabad", "Islamabad Capital Territory", "North", "", "Evergreen Schools"],
  ["Bahria Enclave", "Islamabad", "Islamabad Capital Territory", "North", "", "Crescent Junior"],
  ["Saddar", "Rawalpindi", "Punjab", "North", "", "Evergreen Schools"],
  ["Chaklala", "Rawalpindi", "Punjab", "North", "", "Crescent Junior"],
  ["University Town", "Peshawar", "Khyber Pakhtunkhwa", "North", "", "Evergreen Schools"],
  ["Hayatabad", "Peshawar", "Khyber Pakhtunkhwa", "North", "", "Crescent Junior"],
  ["Clifton", "Karachi", "Sindh", "South", "", "Horizon Academy"],
  ["Gulshan", "Karachi", "Sindh", "South", "", "Evergreen Schools"],
  ["North Nazimabad", "Karachi", "Sindh", "South", "", "Evergreen Schools"],
  ["Defence", "Karachi", "Sindh", "South", "", "Horizon Academy"],
  ["Latifabad", "Hyderabad", "Sindh", "South", "", "Crescent Junior"],
];

const r = rng("world-campuses");
export const CAMPUSES: Campus[] = SEEDS.map(([area, city, province, region, , brand], i) => {
  const base = randInt(r, 260, 920);
  const hasCap = i !== 7 && i !== 18; // two campuses without a capacity record
  const over = i === 2 || i === 21; // two campuses above capacity
  return {
    id: 101 + i,
    name: `${brand.split(" ")[0]} ${area}`,
    brand,
    region,
    province,
    city,
    base,
    capacity: hasCap ? Math.round((over ? base * 0.97 : base * (1.12 + r() * 0.3)) / 10) * 10 : 0,
    growth: (r() - 0.35) * 0.18,
  };
});

export const CAMPUS_BY_ID = new Map(CAMPUSES.map((c) => [c.id, c]));
export const CAMPUS_BY_NAME = new Map(CAMPUSES.map((c) => [c.name, c]));

export const TIERS = [
  { id: 1, name: "Early Years" },
  { id: 2, name: "Primary" },
  { id: 3, name: "Middle School" },
] as const;

export const CLASSES = [
  { id: 1, name: "Playgroup", tier: 1, w: 0.9 },
  { id: 2, name: "Nursery", tier: 1, w: 1.1 },
  { id: 3, name: "Prep", tier: 1, w: 1.2 },
  { id: 4, name: "Grade 1", tier: 2, w: 1.2 },
  { id: 5, name: "Grade 2", tier: 2, w: 1.1 },
  { id: 6, name: "Grade 3", tier: 2, w: 1.0 },
  { id: 7, name: "Grade 4", tier: 2, w: 1.0 },
  { id: 8, name: "Grade 5", tier: 2, w: 0.95 },
  { id: 9, name: "Grade 6", tier: 3, w: 0.8 },
  { id: 10, name: "Grade 7", tier: 3, w: 0.7 },
  { id: 11, name: "Grade 8", tier: 3, w: 0.6 },
] as const;
const CLASS_W = CLASSES.reduce((a, c) => a + c.w, 0);
export const classShare = (w: number) => w / CLASS_W;

export const SOURCES = ["Walk-in", "Referral", "Social Media", "Website", "Newspaper Ad", "Staff Reference", "Event / Open House"] as const;
