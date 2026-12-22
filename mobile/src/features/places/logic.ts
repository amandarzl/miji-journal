// Pure logic for the "nearby pet stores / vets" feature (no React, no network).

export type PlaceKind = "pet_store" | "vet" | "groomer";

export type Place = {
  id: string; // OSM element id, e.g. "node/123"
  name: string;
  kind: PlaceKind;
  address: string;
  lat: number;
  lon: number;
  /** Cleaned (see cleanPhone) or null. */
  phone: string | null;
  /** Cleaned http(s) link (see cleanWebsite) or null. */
  website: string | null;
  /** Optional extras from OpenStreetMap, used by the store detail screen. */
  mobile?: string | null;
  hours?: string | null; // raw opening_hours text
  messenger?: string | null; // Facebook page name for m.me links
  viber?: string | null;
  /** Open right now, when the data source says so directly (Foursquare). */
  openNow?: boolean | null;
};

export type PlaceWithDistance = Place & { distanceM: number };

export const SEARCH_RADIUS_M = 5000; // smaller area = faster answer from the free servers (the query centre is rounded, see roundCoord)
export const MAX_RESULTS = 40;
const QUERY_LIMIT = 60; // ask the server for fewer elements: it answers faster

/** Round to 2 decimals (~1.1 km). We send this to the public map server instead of the exact position. */
export const roundCoord = (n: number): number => Math.round(n * 100) / 100;

/** Great-circle distance in metres. */
export function haversineMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function buildOverpassQuery(lat: number, lon: number, radiusM: number = SEARCH_RADIUS_M): string {
  const around = `(around:${Math.round(radiusM)},${lat},${lon})`;
  return `[out:json][timeout:10];(nw["shop"="pet"]${around};nw["shop"="pet_grooming"]${around};nw["amenity"="veterinary"]${around};);out center ${QUERY_LIMIT};`;
}

export type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export function addressFromTags(tags: Record<string, string> = {}): string {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [street, tags["addr:city"] ?? tags["addr:suburb"]].filter(Boolean);
  return parts.join(", ");
}

/**
 * OpenStreetMap tags are written by anyone, so treat them as untrusted.
 * Keeps the first number only, and only digits with an optional leading +. Returns null if it does not look like a phone number.
 */
export function cleanPhone(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const first = raw.split(/[;,]/)[0]?.trim() ?? "";
  const plus = first.startsWith("+") ? "+" : "";
  const digits = first.replace(/\D/g, "");
  return digits.length >= 5 && digits.length <= 15 ? plus + digits : null;
}

/** Keeps the first link and only http(s). A bare "example.com" becomes https://example.com. Anything else is dropped. */
export function cleanWebsite(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  let url = raw.split(";")[0]?.trim() ?? "";
  if (!url || /\s/.test(url)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^[^/]*\.[^/]*:\d+(\/|$)/.test(url)) return null; // javascript:, mailto:, data: ...
    url = `https://${url}`;
  }
  return /^https?:\/\/[^/?#]+\.[^/?#]+/i.test(url) ? url : null;
}

/** Pull a Facebook page name out of a link or a bare name. Returns null for anything that is not a plain page name. */
export function facebookUsername(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.split(";")[0]?.trim() ?? "";
  const fromUrl = /facebook\.com\/(?:pg\/)?([A-Za-z0-9.\-_]+)/i.exec(t)?.[1];
  const name = fromUrl ?? (/^[A-Za-z0-9.\-_]+$/.test(t) ? t : null);
  if (!name || name.length < 3 || /^(profile\.php|pages|groups|people|share|sharer)$/i.test(name)) return null;
  return name;
}

export const telUrl = (phone: string): string => `tel:${phone}`;

// ---- Nominatim (OpenStreetMap search): a second, independent source when the Overpass servers are overloaded ----
export const NOMINATIM_QUERIES = ["pet shop", "veterinary clinic", "pet grooming"];

/** "left,top,right,bottom" box of about `radiusM` around the point, as Nominatim expects. */
export function nominatimViewbox(lat: number, lon: number, radiusM: number = SEARCH_RADIUS_M): string {
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const f = (n: number) => n.toFixed(5);
  return `${f(lon - dLon)},${f(lat + dLat)},${f(lon + dLon)},${f(lat - dLat)}`;
}

type NominatimResult = {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  category?: string;
  type?: string;
  name?: string;
  address?: Record<string, string>;
  extratags?: Record<string, string> | null;
};

/**
 * Turn Nominatim results into the same element shape Overpass returns, so parseOverpass does the rest.
 * Keeps only real pet stores, groomers and vets (a search for "veterinary" also finds offices and boards).
 */
export function nominatimToElements(results: unknown): OsmElement[] {
  if (!Array.isArray(results)) return [];
  const seen = new Set<string>();
  const out: OsmElement[] = [];
  for (const r of results as NominatimResult[]) {
    const isPlace =
      (r.category === "shop" && (r.type === "pet" || r.type === "pet_grooming")) || (r.category === "amenity" && r.type === "veterinary");
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    if (!isPlace || !r.osm_type || typeof r.osm_id !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const key = `${r.osm_type}/${r.osm_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const a = r.address ?? {};
    const tags: Record<string, string> = { ...(r.extratags ?? {}), [r.category!]: r.type! };
    if (r.name) tags.name = r.name;
    if (a.house_number) tags["addr:housenumber"] = a.house_number;
    if (a.road) tags["addr:street"] = a.road;
    const city = a.city ?? a.town ?? a.village ?? a.suburb;
    if (city) tags["addr:city"] = city;
    out.push({ type: r.osm_type, id: r.osm_id, lat, lon, tags });
  }
  return out;
}

// ---- Foursquare Places: licensed business data with phone, website and hours for far more places than OpenStreetMap ----
export const FOURSQUARE_CATEGORY_IDS = [
  "4bf58dd8d48988d100951735", // Pet supplies stores
  "4d954af4a243a5684765b473", // Veterinarians
  "63be6904847c3692a84b9b79", // Pet grooming services
];

type FoursquareResult = {
  fsq_place_id?: string;
  fsq_id?: string;
  name?: string;
  latitude?: number;
  longitude?: number;
  geocodes?: { main?: { latitude?: number; longitude?: number } };
  categories?: { name?: string }[];
  location?: { formatted_address?: string; address?: string; locality?: string };
  tel?: string;
  website?: string;
  hours?: { display?: string; open_now?: boolean } | null;
};

/** Turn a Foursquare Place Search response ({ results: [...] }) into places. Drops anything that is not a pet store, groomer or vet. */
export function parseFoursquare(json: unknown): Place[] {
  const results = (json as { results?: FoursquareResult[] } | null)?.results;
  if (!Array.isArray(results)) return [];
  const out: Place[] = [];
  for (const r of results) {
    const id = r.fsq_place_id ?? r.fsq_id;
    const lat = r.latitude ?? r.geocodes?.main?.latitude;
    const lon = r.longitude ?? r.geocodes?.main?.longitude;
    const name = r.name?.trim();
    if (!id || !name || typeof lat !== "number" || typeof lon !== "number") continue;
    const categories = (r.categories ?? []).map((c) => c.name ?? "").join(" | ");
    if (!/pet|veterin|groom|animal/i.test(categories)) continue; // e.g. a "pet-friendly" cafe
    const kind: PlaceKind = /veterin/i.test(categories) ? "vet" : /groom/i.test(categories) ? "groomer" : "pet_store";
    const address = r.location?.formatted_address?.trim() || [r.location?.address, r.location?.locality].filter(Boolean).join(", ");
    out.push({
      id: `fsq/${id}`,
      name,
      kind,
      address,
      lat,
      lon,
      phone: cleanPhone(r.tel),
      website: cleanWebsite(r.website),
      hours: r.hours?.display?.trim().slice(0, 300) || null,
      openNow: typeof r.hours?.open_now === "boolean" ? r.hours.open_now : null,
    });
  }
  return out;
}

// ---- Google Places (New) Nearby Search: best phone / website / hours coverage ----
// Phone, website and opening hours are Google's "Enterprise" fields: 1,000 free requests a month, then billed.
export const GOOGLE_MONTHLY_LIMIT = 600; // our own stop, well under the free 1,000, counted per phone
export const GOOGLE_PLACE_TYPES = ["pet_store", "veterinary_care"];
export const GOOGLE_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.types",
  "places.primaryType",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.regularOpeningHours",
].join(",");

/** "2026-12": the calendar month a usage counter belongs to. */
export const monthKey = (d: Date = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

type GooglePlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
};

/** Turn a Google Nearby Search (New) response ({ places: [...] }) into places. */
export function parseGoogle(json: unknown): Place[] {
  const places = (json as { places?: GooglePlace[] } | null)?.places;
  if (!Array.isArray(places)) return [];
  const out: Place[] = [];
  for (const g of places) {
    const name = g.displayName?.text?.trim();
    const lat = g.location?.latitude;
    const lon = g.location?.longitude;
    if (!g.id || !name || typeof lat !== "number" || typeof lon !== "number") continue;
    const types = [g.primaryType ?? "", ...(g.types ?? [])];
    const kind: PlaceKind = types.includes("veterinary_care") ? "vet" : /groom/i.test(name) ? "groomer" : "pet_store";
    out.push({
      id: `google/${g.id}`,
      name,
      kind,
      address: g.formattedAddress?.trim() ?? "",
      lat,
      lon,
      phone: cleanPhone(g.internationalPhoneNumber),
      website: cleanWebsite(g.websiteUri),
      hours: g.regularOpeningHours?.weekdayDescriptions?.join("; ").slice(0, 300) || null,
      openNow: typeof g.regularOpeningHours?.openNow === "boolean" ? g.regularOpeningHours.openNow : null,
    });
  }
  return out;
}

/** Turn an Overpass JSON response into places. Drops elements with no position; names fall back to the kind. */
export function parseOverpass(json: unknown): Place[] {
  const elements = (json as { elements?: OsmElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const places: Place[] = [];
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lon !== "number") continue;
    const tags = el.tags ?? {};
    const kind: PlaceKind = tags.amenity === "veterinary" ? "vet" : tags.shop === "pet_grooming" ? "groomer" : "pet_store";
    places.push({
      id: `${el.type}/${el.id}`,
      name: tags.name?.trim() || (kind === "vet" ? "Veterinary clinic" : kind === "groomer" ? "Pet groomer" : "Pet store"),
      kind,
      address: addressFromTags(tags),
      lat,
      lon,
      phone: cleanPhone(tags.phone ?? tags["contact:phone"]),
      website: cleanWebsite(tags.website ?? tags["contact:website"]),
      mobile: cleanPhone(tags.mobile ?? tags["contact:mobile"]),
      hours: tags.opening_hours?.trim().slice(0, 300) || null,
      messenger: facebookUsername(tags["contact:facebook"] ?? tags.facebook),
      viber: cleanPhone(tags["contact:viber"] ?? tags.viber),
    });
  }
  return places;
}

/** Add distances from `origin`, sort nearest first, keep the closest `limit`. */
export function withDistances(
  places: Place[],
  origin: { lat: number; lon: number },
  limit: number = MAX_RESULTS,
): PlaceWithDistance[] {
  return places
    .map((p) => ({ ...p, distanceM: haversineMeters(origin, p) }))
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Visit reasons offered as chips in the appointment form. These are suggestions, not what a particular shop offers. */
export const SERVICES: Record<PlaceKind, string[]> = {
  vet: ["Vet checkup", "Vaccination", "Dental cleaning", "Emergency visit"],
  groomer: ["Full grooming", "Bath & dry", "Nail trim", "Haircut"],
  pet_store: ["Food & supplies pickup", "Product inquiry"],
};
export const servicesFor = (kind: PlaceKind | null): string[] =>
  kind ? SERVICES[kind] : ["Vet checkup", "Vaccination", "Full grooming", "Bath & dry", "Nail trim"];

export const kindLabel = (kind: PlaceKind): string => (kind === "vet" ? "Vet" : kind === "groomer" ? "Groomer" : "Pet store");

/**
 * Links that open the system maps app. With a name they SEARCH for the business near the saved position, so Maps shows the
 * business listing (Call, website, hours, directions). A bare coordinate link only drops a pin, which has none of those.
 * Without a name they fall back to the coordinates.
 */
export type MapsTarget = { lat: number; lon: number; name?: string; address?: string };

export const googleMapsUrl = (p: MapsTarget): string => {
  const query = p.name ? [p.name, p.address].filter(Boolean).join(", ") : `${p.lat},${p.lon}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
};
export const appleMapsUrl = (p: MapsTarget): string =>
  p.name
    ? `https://maps.apple.com/?q=${encodeURIComponent(p.name)}&sll=${p.lat},${p.lon}`
    : `https://maps.apple.com/?ll=${p.lat},${p.lon}`;
