import AsyncStorage from "@react-native-async-storage/async-storage";

import { GOOGLE_MONTHLY_LIMIT, monthKey, roundCoord, withDistances, type Place, type PlaceWithDistance } from "./logic";

export type PlaceSource = "google" | "foursquare" | "openstreetmap";

// Places barely change, so keep the last answer for each ~1 km area on the phone. Opening the screen again is then
// instant, and it still shows something when the free map servers are down. Only places are stored, never your position.
const KEY_PREFIX = "places:v2:"; // v2: lists now remember their source (older v1 lists are ignored)
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
/** A list this recent is shown without asking the servers again (saves the limited Google allowance). */
export const FRESH_MS = 3 * 24 * 60 * 60 * 1000;

export const cacheKey = (lat: number, lon: number): string => `${KEY_PREFIX}${roundCoord(lat)},${roundCoord(lon)}`;

export async function saveCachedPlaces(
  origin: { lat: number; lon: number },
  places: Place[],
  source: PlaceSource,
  now: number = Date.now(),
): Promise<void> {
  try {
    await AsyncStorage.setItem(cacheKey(origin.lat, origin.lon), JSON.stringify({ at: now, source, places }));
  } catch {
    // the cache is an optimisation; ignore storage errors
  }
}

/** Cached places for this area with fresh distances, or null if there is nothing usable. */
export async function readCachedPlaces(
  origin: { lat: number; lon: number },
  now: number = Date.now(),
): Promise<{ places: PlaceWithDistance[]; at: number; source: PlaceSource } | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(origin.lat, origin.lon));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; source?: PlaceSource; places?: Place[] };
    if (typeof parsed.at !== "number" || !Array.isArray(parsed.places) || now - parsed.at > MAX_AGE_MS) return null;
    return { places: withDistances(parsed.places, origin), at: parsed.at, source: parsed.source ?? "openstreetmap" };
  } catch {
    return null;
  }
}

// How many paid-tier Google requests this phone has made this month. Stored only on the phone.
const USAGE_PREFIX = "places:google-usage:";

export async function googleUsageThisMonth(now: Date = new Date()): Promise<number> {
  try {
    return Number((await AsyncStorage.getItem(USAGE_PREFIX + monthKey(now))) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export async function googleAllowed(now: Date = new Date()): Promise<boolean> {
  return (await googleUsageThisMonth(now)) < GOOGLE_MONTHLY_LIMIT;
}

/** Call BEFORE each Google request, so a request that is cancelled or fails still counts (it may be billed). */
export async function countGoogleRequest(now: Date = new Date()): Promise<void> {
  try {
    await AsyncStorage.setItem(USAGE_PREFIX + monthKey(now), String((await googleUsageThisMonth(now)) + 1));
  } catch {
    // ignore storage errors
  }
}

/** Remove everything this feature stored on the phone (cached place lists). Used on sign-out and account deletion. */
export async function clearLocalData(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith("places:")));
  } catch {
    // best effort
  }
}
