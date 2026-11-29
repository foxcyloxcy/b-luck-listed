export type Category =
  | "Restaurant"
  | "Cafe"
  | "Hotel"
  | "Attraction"
  | "Shop"
  | "Other";
export type Dish = {
  name: string;
  rating: number;
  price: number | null;
  note: string;
};
export const categories: Category[] = [
  "Restaurant",
  "Cafe",
  "Hotel",
  "Attraction",
  "Shop",
  "Other",
];
export const dimensions = {
  Restaurant: ["Food", "Service", "Cleanliness", "Value"],
  Cafe: ["Food", "Service", "Cleanliness", "Value"],
  Hotel: ["Comfort", "Service", "Cleanliness", "Value"],
  Attraction: ["Experience", "Facilities", "Accessibility", "Value"],
  Shop: ["Product", "Service", "Cleanliness", "Value"],
  Other: ["Experience", "Service", "Cleanliness", "Value"],
} as const;
export type Entry = {
  id: string;
  brand: string;
  branch: string;
  city: string;
  address: string;
  category: Category;
  visit_date: string;
  title: string;
  note: string;
  overall: number;
  scores: Record<string, number>;
  dishes: Dish[];
  wait_minutes: number | null;
  spent: number | null;
  source_url: string;
  status: "draft" | "published";
  resolved: boolean;
  update_note: string;
  created_at: string;
  origin?: "personal" | "community";
  verification_method?: "independent_revisit" | "independent_corroboration" | null;
  verification_summary?: string | null;
  verified_at?: string | null;
  contributor_id?: string | null;
  contributor_name?: string | null;
  place_id?: string | null;
};
export const isNegative = (e: Pick<Entry, "overall" | "dishes">) =>
  e.overall <= 3 || e.dishes.some((d) => d.rating <= 2);
export const publicEntries = (entries: Entry[]) =>
  entries.filter((e) => e.status === "published" && isNegative(e) &&
    (e.origin !== "community" || Boolean(e.verified_at && e.verification_method && e.verification_summary)));
export const branchKey = (e: Pick<Entry, "brand" | "branch" | "city">) =>
  [e.brand, e.branch, e.city]
    .map((v) =>
      v
        .normalize("NFKC")
        .replace(/[’‘]/g, "'")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase(),
    )
    .join("|");
export const average = (numbers: number[]) =>
  numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null;
export const fmtScore = (n: number | null) => (n === null ? "—" : n.toFixed(1));
export const pesos = (n: number | null) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        maximumFractionDigits: 0,
      }).format(n);
export const formatDate = (s: string) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${s.slice(0, 10)}T12:00:00Z`));
export const manilaDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const activeEntries = (entries: Entry[]) =>
  publicEntries(entries).filter((e) => !e.resolved);
export function stats(entries: Entry[]) {
  const all = publicEntries(entries),
    active = all.filter((e) => !e.resolved),
    dishes = active.flatMap((e) => e.dishes);
  return {
    entries: active.length,
    branches: new Set(active.map(branchKey)).size,
    avg: average(active.map((e) => e.overall)),
    dishes: dishes.length,
    lows: dishes.filter((d) => d.rating <= 2).length,
    resolved: all.length - active.length,
    cities: new Set(active.map((e) => e.city.toLowerCase())).size,
  };
}
export function groups(entries: Entry[]) {
  const result = new Map<string, Entry[]>();
  for (const e of activeEntries(entries)) {
    const k = branchKey(e);
    result.set(k, [...(result.get(k) ?? []), e]);
  }
  return Array.from(result.values())
    .map((list) => ({
      brand: list[0].brand,
      branch: list[0].branch,
      city: list[0].city,
      count: list.length,
      avg: average(list.map((e) => e.overall)),
      dishAvg: average(list.flatMap((e) => e.dishes.map((d) => d.rating))),
      last: list
        .map((e) => e.visit_date)
        .sort()
        .at(-1)!,
    }))
    .sort((a, b) => (a.avg ?? 5) - (b.avg ?? 5));
}
export function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}
export function validate(e: Entry): string | null {
  if (
    !e.brand.trim() ||
    !e.branch.trim() ||
    !e.city.trim() ||
    !e.title.trim() ||
    !e.note.trim()
  )
    return "Complete the place, branch, city, title and first-hand notes.";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(e.visit_date) ||
    Number.isNaN(Date.parse(e.visit_date)) ||
    e.visit_date > manilaDate()
  )
    return "Enter a valid visit date that is not in the future.";
  const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;
  if (
    !valid(e.overall) ||
    dimensions[e.category].some((k) => !valid(e.scores[k]))
  )
    return "All scores must be between 1 and 5 stars.";
  if (
    e.dishes.some(
      (d) =>
        !d.name.trim() ||
        !valid(d.rating) ||
        (d.price !== null && (!Number.isFinite(d.price) || d.price < 0)),
    )
  )
    return "Check every dish name, star rating and price.";
  if (
    [e.spent, e.wait_minutes].some(
      (n) => n !== null && (!Number.isFinite(n) || n < 0),
    )
  )
    return "Spend and waiting time must be non-negative.";
  if (e.source_url && !safeUrl(e.source_url))
    return "Use a valid http or https source URL.";
  if (e.status === "published" && !isNegative(e))
    return "Only experiences that missed the mark can be published. Save this as a private draft.";
  if (e.resolved && !e.update_note.trim())
    return "Add a follow-up note before marking improved.";
  return null;
}
export function newEntry(): Entry {
  return {
    id: crypto.randomUUID(),
    brand: "",
    branch: "",
    city: "",
    address: "",
    category: "Restaurant",
    visit_date: manilaDate(),
    title: "",
    note: "",
    overall: 3,
    scores: { Food: 3, Service: 3, Cleanliness: 3, Value: 3 },
    dishes: [],
    wait_minutes: null,
    spent: null,
    source_url: "",
    status: "draft",
    resolved: false,
    update_note: "",
    created_at: new Date().toISOString(),
  };
}
