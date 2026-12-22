import * as Location from "expo-location";

export type LocationResult =
  | { status: "ok"; lat: number; lon: number }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "error"; message: string };

/** Foreground location. Asks for permission only if we do not have it yet and still may ask. */
export async function getUserLocation(): Promise<LocationResult> {
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return { status: "denied", canAskAgain: perm.canAskAgain };

    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { status: "ok", lat: pos.coords.latitude, lon: pos.coords.longitude };
    } catch {
      const last = await Location.getLastKnownPositionAsync();
      if (last) return { status: "ok", lat: last.coords.latitude, lon: last.coords.longitude };
      return { status: "error", message: "Could not get your location. Check that Location Services are on." };
    }
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "Could not get your location." };
  }
}
