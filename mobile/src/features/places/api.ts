import { countGoogleRequest, googleAllowed, saveCachedPlaces, type PlaceSource } from "./cache";
import {
  NOMINATIM_QUERIES,
  SEARCH_RADIUS_M,
  buildOverpassQuery,
  nominatimToElements,
  nominatimViewbox,
  FOURSQUARE_CATEGORY_IDS,
  GOOGLE_FIELD_MASK,
  GOOGLE_PLACE_TYPES,
  parseFoursquare,
  parseGoogle,
  parseOverpass,
  roundCoord,
  withDistances,
  type PlaceWithDistance,
} from "./logic";

// Community-run public Overpass servers. Any of them can be down, overloaded or return an error page at any
// time, so we try them in order and keep going until one gives real JSON. Order = preference.
export const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const PER_SERVER_TIMEOUT_MS = 15_000;
const STAGGER_MS = 1_500; // hedge: start the next server if the earlier ones have not answered yet

let lastGood: string | null = null; // start with the server that worked last time

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Ask the servers at (nearly) the same time and use the first valid answer.
 * Servers start 1.5 s apart, or immediately when an earlier one fails, so a dead server costs almost nothing
 * and the community servers are not all hit for every search. "Valid" = HTTP 200 and a JSON body with an
 * `elements` array (error pages are HTML and fail this check).
 * Rejects with an Error whose message is safe to show to the user.
 */
export function queryOverpass(
  query: string,
  endpoints: string[] = OVERPASS_ENDPOINTS,
  fetchFn: FetchFn = fetch,
  timeoutMs: number = PER_SERVER_TIMEOUT_MS,
  staggerMs: number = STAGGER_MS,
): Promise<unknown> {
  const ordered = lastGood && endpoints.includes(lastGood) ? [lastGood, ...endpoints.filter((e) => e !== lastGood)] : endpoints;
  return new Promise((resolve, reject) => {
    const started: boolean[] = ordered.map(() => false);
    const controllers: AbortController[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    let settled = false;
    let failed = 0;
    let sawBusy = false;

    const finish = (done: () => void) => {
      settled = true;
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort()); // stop the slower requests
      done();
    };

    const launchNext = () => {
      const i = started.indexOf(false);
      if (i >= 0) void launch(i);
    };

    const fail = () => {
      failed += 1;
      if (settled) return;
      if (failed >= ordered.length) {
        finish(() =>
          reject(
            new Error(
              sawBusy
                ? "The map servers are busy right now. Try again in a minute."
                : "Could not load places. The free map servers may be down, or you may be offline. Try again shortly.",
            ),
          ),
        );
      } else {
        launchNext(); // do not wait for the stagger timer
      }
    };

    const launch = async (i: number) => {
      if (settled || started[i]) return;
      started[i] = true;
      const url = ordered[i];
      const controller = new AbortController();
      controllers.push(controller);
      timers.push(setTimeout(() => controller.abort(), timeoutMs));
      try {
        const response = await fetchFn(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
            "User-Agent": "miji-journal/1.0", // some servers reject anonymous clients
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        if (response.status === 429 || response.status === 504) sawBusy = true;
        if (response.ok) {
          const json: unknown = await response.json(); // an HTML error page throws here
          if (Array.isArray((json as { elements?: unknown } | null)?.elements)) {
            if (!settled) {
              lastGood = url;
              finish(() => resolve(json));
            }
            return;
          }
        }
      } catch {
        // network error, timeout, or non-JSON body: this server is no good right now
      }
      fail();
    };

    ordered.forEach((_, i) => {
      if (i === 0) void launch(0);
      else timers.push(setTimeout(() => void launch(i), i * staggerMs));
    });
  });
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_TIMEOUT_MS = 10_000;
const NOMINATIM_GAP_MS = 1_100; // Nominatim allows at most one request per second
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Search OpenStreetMap's Nominatim service for pet shops, vets and groomers in a box around the point.
 * Runs the searches one second apart (the service's rule). Returns Overpass-shaped JSON; throws only if every search failed.
 */
export async function queryNominatim(origin: { lat: number; lon: number }, fetchFn: FetchFn = fetch): Promise<unknown> {
  const viewbox = nominatimViewbox(origin.lat, origin.lon);
  const elements: unknown[] = [];
  let succeeded = 0;
  for (let i = 0; i < NOMINATIM_QUERIES.length; i++) {
    if (i > 0) await sleep(NOMINATIM_GAP_MS);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
    try {
      const url = `${NOMINATIM_URL}?q=${encodeURIComponent(NOMINATIM_QUERIES[i])}&format=jsonv2&viewbox=${viewbox}&bounded=1&limit=40&extratags=1&addressdetails=1`;
      const response = await fetchFn(url, { headers: { Accept: "application/json", "User-Agent": "miji-journal/1.0" }, signal: controller.signal });
      if (!response.ok) continue;
      const json: unknown = await response.json();
      if (Array.isArray(json)) {
        succeeded += 1;
        elements.push(...nominatimToElements(json));
      }
    } catch {
      // this search failed; the others may still work
    } finally {
      clearTimeout(timer);
    }
  }
  if (succeeded === 0) throw new Error("Nominatim unavailable");
  return { elements };
}

/** Resolve with the first source that returns places. If none do: an empty list if any answered, otherwise the first error. */
export function firstWithPlaces<T>(sources: Promise<T[]>[]): Promise<T[]> {
  return new Promise((resolve, reject) => {
    let pending = sources.length;
    let answeredEmpty = false;
    let firstError: unknown;
    const done = () => {
      pending -= 1;
      if (pending > 0) return;
      if (answeredEmpty) resolve([]);
      else reject(firstError);
    };
    for (const source of sources) {
      source.then(
        (places) => {
          if (places.length > 0) resolve(places);
          else answeredEmpty = true;
          done();
        },
        (error: unknown) => {
          firstError ??= error;
          done();
        },
      );
    }
  });
}

// Foursquare Places (optional). Create a key at foursquare.com/developers and put it in mobile/.env as
// EXPO_PUBLIC_FOURSQUARE_API_KEY. EXPO_PUBLIC_ values are bundled into the app, so treat this key as low-value and revocable.
const FOURSQUARE_URL = "https://places-api.foursquare.com/places/search";
const FOURSQUARE_TIMEOUT_MS = 8_000;
const FOURSQUARE_VERSION = "2025-06-17";

/** Search Foursquare for pet stores, vets and groomers around the point. Throws on any failure so the caller can fall back. */
export async function queryFoursquare(
  origin: { lat: number; lon: number },
  apiKey: string,
  fetchFn: FetchFn = fetch,
): Promise<unknown> {
  const params = new URLSearchParams({
    ll: `${origin.lat},${origin.lon}`,
    radius: String(SEARCH_RADIUS_M),
    fsq_category_ids: FOURSQUARE_CATEGORY_IDS.join(","),
    sort: "DISTANCE",
    limit: "50",
    tel_format: "E164",
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FOURSQUARE_TIMEOUT_MS);
  try {
    const response = await fetchFn(`${FOURSQUARE_URL}?${params.toString()}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}`, "X-Places-Api-Version": FOURSQUARE_VERSION },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Foursquare ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Foursquare first (best contact data) when a key is configured; empty if it is not configured or fails. */
async function tryFoursquare(origin: { lat: number; lon: number }): Promise<ReturnType<typeof parseFoursquare>> {
  const apiKey = process.env.EXPO_PUBLIC_FOURSQUARE_API_KEY;
  if (!apiKey) return [];
  try {
    return parseFoursquare(await queryFoursquare(origin, apiKey));
  } catch (e) {
    if (__DEV__) console.log("[places] Foursquare failed, using OpenStreetMap:", e instanceof Error ? e.message : e);
    return [];
  }
}

// Google Places (New) Nearby Search (optional). Put a key in mobile/.env as EXPO_PUBLIC_GOOGLE_PLACES_API_KEY.
// Phone/website/hours are billed fields: Google gives 1,000 free requests a month. miji stops at GOOGLE_MONTHLY_LIMIT per phone,
// and only calls Google when there is no recent saved list. EXPO_PUBLIC_ values are bundled into the app, so restrict the key
// to the Places API and set a daily quota in Google Cloud.
const GOOGLE_URL = "https://places.googleapis.com/v1/places:searchNearby";
const GOOGLE_TIMEOUT_MS = 8_000;

export async function queryGoogle(origin: { lat: number; lon: number }, apiKey: string, fetchFn: FetchFn = fetch): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOOGLE_TIMEOUT_MS);
  try {
    const response = await fetchFn(GOOGLE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": GOOGLE_FIELD_MASK },
      body: JSON.stringify({
        includedTypes: GOOGLE_PLACE_TYPES,
        maxResultCount: 20,
        rankPreference: "DISTANCE",
        locationRestriction: { circle: { center: { latitude: origin.lat, longitude: origin.lon }, radius: SEARCH_RADIUS_M } },
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Google ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function tryGoogle(origin: { lat: number; lon: number }): Promise<ReturnType<typeof parseGoogle>> {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY;
  if (!apiKey) return [];
  if (!(await googleAllowed())) {
    if (__DEV__) console.log("[places] monthly Google limit reached on this phone, using other sources");
    return [];
  }
  await countGoogleRequest(); // count first: a request that fails or times out may still be billed
  try {
    return parseGoogle(await queryGoogle(origin, apiKey));
  } catch (e) {
    if (__DEV__) console.log("[places] Google failed, using other sources:", e instanceof Error ? e.message : e);
    return [];
  }
}

/** The best source this build can use, so a saved list from a weaker source is refreshed. */
export function preferredSource(): PlaceSource {
  if (process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY) return "google";
  if (process.env.EXPO_PUBLIC_FOURSQUARE_API_KEY) return "foursquare";
  return "openstreetmap";
}
const RANK: Record<PlaceSource, number> = { openstreetmap: 0, foursquare: 1, google: 2 };
/** True when a saved list came from a source at least as good as the best one configured now. */
export const cacheMatchesBestSource = (cachedSource: PlaceSource): boolean => RANK[cachedSource] >= RANK[preferredSource()];

/**
 * Nearby pet stores, groomers and vets.
 * Order: Google (if a key is set and the monthly limit is not reached), then Foursquare (if a key is set), then two free
 * OpenStreetMap services asked at the same time. Each step is used only if the one before it fails or finds nothing.
 * Privacy: only a ~1 km-rounded position leaves the phone; exact distances are computed here.
 */
export async function searchNearbyPlaces(origin: { lat: number; lon: number }): Promise<{ places: PlaceWithDistance[]; source: PlaceSource }> {
  const rounded = { lat: roundCoord(origin.lat), lon: roundCoord(origin.lon) };
  const query = buildOverpassQuery(rounded.lat, rounded.lon);
  let source: PlaceSource = "google";
  let places = await tryGoogle(rounded);
  if (places.length === 0) {
    source = "foursquare";
    places = await tryFoursquare(rounded);
  }
  if (places.length === 0) {
    source = "openstreetmap";
    places = await firstWithPlaces([queryOverpass(query).then(parseOverpass), queryNominatim(rounded).then(parseOverpass)]);
  }
  if (places.length > 0) void saveCachedPlaces(origin, places, source); // never overwrite a good cache with an empty answer
  return { places: withDistances(places, origin), source };
}

export async function fetchNearbyPlaces(origin: { lat: number; lon: number }): Promise<PlaceWithDistance[]> {
  return (await searchNearbyPlaces(origin)).places;
}
