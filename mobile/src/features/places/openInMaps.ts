import { Linking, Platform } from "react-native";

import { appleMapsUrl, googleMapsUrl, type MapsTarget } from "./logic";

/** Open a place's listing in the phone's maps app (Apple Maps on iPhone, Google Maps elsewhere). Failures are ignored. */
export function openInMaps(place: MapsTarget): void {
  Linking.openURL(Platform.OS === "ios" ? appleMapsUrl(place) : googleMapsUrl(place)).catch(() => {});
}
