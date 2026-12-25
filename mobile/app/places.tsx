import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { cacheMatchesBestSource, fetchNearbyPlaces } from "@/src/features/places/api";
import { FRESH_MS, readCachedPlaces } from "@/src/features/places/cache";
import { getUserLocation } from "@/src/features/places/location";
import { appleMapsUrl, formatDistance, googleMapsUrl, kindLabel, telUrl, type PlaceKind, type PlaceWithDistance } from "@/src/features/places/logic";
import PlacesMap from "@/src/features/places/PlacesMap";
import { setPickedPlace } from "@/src/features/places/picker";
import type { IconName } from "@/src/Icon";
import { C, CARE_COLORS, themed, useTheme } from "@/src/theme";
import { Button, ErrorText, IconTile, styles } from "@/src/ui";
import { SavedToast } from "@/src/Toast";

type State =
  | { phase: "locating" }
  | { phase: "loading" }
  | { phase: "denied"; canAskAgain: boolean }
  | { phase: "error"; message: string }
  | { phase: "ready"; origin: { lat: number; lon: number }; places: PlaceWithDistance[]; note?: string };

const FILTERS: { label: string; kind: PlaceKind | null }[] = [
  { label: "All", kind: null },
  { label: "Pet stores", kind: "pet_store" },
  { label: "Groomers", kind: "groomer" },
  { label: "Vets", kind: "vet" },
];

const KIND_LOOK: Record<PlaceKind, { icon: IconName; bg: string; ink: string }> = themed(() => ({
  pet_store: { icon: "store", ...CARE_COLORS.walk },
  groomer: { icon: "groomer", ...CARE_COLORS.sleep },
  vet: { icon: "health", ...CARE_COLORS.health },
}));

const openSystemMaps = (url: string) => Linking.openURL(url).catch(() => {});
const searchUrl = () =>
  Platform.OS === "ios" ? "https://maps.apple.com/?q=pet+store" : "https://www.google.com/maps/search/?api=1&query=pet+store";

/** Pet stores + vets near you. `?pick=1` means we were opened from the appointment form to choose a place. */
export default function PlacesScreen() {
  useTheme();
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const picking = pick === "1";
  const [state, setState] = useState<State>({ phase: "locating" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PlaceKind | null>(null);

  const loadPlaces = useCallback(async (force: boolean) => {
    setState({ phase: "locating" });
    const loc = await getUserLocation();
    if (loc.status === "denied") return setState({ phase: "denied", canAskAgain: loc.canAskAgain });
    if (loc.status === "error") return setState({ phase: "error", message: loc.message });
    const origin = { lat: loc.lat, lon: loc.lon };
    setState({ phase: "loading" });
    // Show the list saved from last time straight away, then refresh it in the background.
    const cached = await readCachedPlaces(origin);
    const savedOn = cached ? new Date(cached.at).toLocaleDateString() : "";
    const keepOrPickFirst = (places: PlaceWithDistance[]) => (prev: string | null) =>
      prev && places.some((p) => p.id === prev) ? prev : (places[0]?.id ?? null);
    const recent = cached && Date.now() - cached.at < FRESH_MS && cacheMatchesBestSource(cached.source);
    if (cached && recent && !force) {
      // Recent list from the best source: no need to ask the servers again (some sources have a limited free allowance).
      setState({ phase: "ready", origin, places: cached.places, note: `Saved list from ${savedOn}.` });
      setSelectedId(keepOrPickFirst(cached.places));
      return;
    }
    if (cached) {
      setState({ phase: "ready", origin, places: cached.places, note: `Showing the list saved on ${savedOn}. Checking for updates…` });
      setSelectedId(keepOrPickFirst(cached.places));
    }
    try {
      const places = await fetchNearbyPlaces(origin);
      setState({ phase: "ready", origin, places });
      setSelectedId(keepOrPickFirst(places));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not load nearby places.";
      if (cached) setState({ phase: "ready", origin, places: cached.places, note: `Couldn’t refresh (${message}) Showing the list saved on ${savedOn}.` });
      else setState({ phase: "error", message });
    }
  }, []);
  const load = useCallback(() => loadPlaces(false), [loadPlaces]);
  const refresh = useCallback(() => loadPlaces(true), [loadPlaces]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch on open; load() only sets state after awaits
    load();
  }, [load]);

  if (state.phase === "locating" || state.phase === "loading") {
    return (
      <View style={[styles.screen, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={C.green} />
        <Text style={[styles.muted, { marginTop: 12, marginBottom: 12, textAlign: "center" }]}>
          {state.phase === "locating" ? "Finding your location…" : "Looking for pet stores, groomers and vets nearby…"}
        </Text>
        {state.phase === "loading" ? <Button title="Search in Maps instead" secondary onPress={() => openSystemMaps(searchUrl())} /> : null}
      </View>
    );
  }

  if (state.phase === "denied") {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Location is off</Text>
        <Text style={{ marginBottom: 12 }}>
          miji uses your location only to list pet stores and vets near you.
          {state.canAskAgain ? "" : " You can turn it on in Settings → miji (or Expo Go) → Location."}
        </Text>
        {state.canAskAgain ? <Button title="Allow location" onPress={load} /> : <Button title="Open Settings" onPress={() => Linking.openSettings()} />}
        <Button title="Search in Maps instead" secondary onPress={() => openSystemMaps(searchUrl())} />
      </View>
    );
  }

  if (state.phase === "error") {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Couldn’t load places</Text>
        <ErrorText>{state.message}</ErrorText>
        <Button title="Try again" onPress={load} />
        <Button title="Search in Maps instead" secondary onPress={() => openSystemMaps(searchUrl())} />
      </View>
    );
  }

  const shown = state.places.filter((p) => !filter || p.kind === filter);
  const selected = shown.find((p) => p.id === selectedId) ?? null;

  const choose = () => {
    if (!selected) return;
    setPickedPlace(selected);
    if (picking) router.back();
    else router.push("/appointment"); // the form picks the place up when it opens
  };

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <ScrollView contentContainerStyle={styles.content}>
        {state.note ? <Text style={[styles.muted, { marginBottom: 8 }]}>{state.note}</Text> : null}
        {state.note?.startsWith("Saved list") ? <Button title="Refresh list" secondary onPress={refresh} /> : null}
        <PlacesMap origin={state.origin} places={shown} selectedId={selected?.id ?? null} onSelect={setSelectedId} />

        <View style={[styles.row, { flexWrap: "wrap", marginTop: 12 }]}>
          {FILTERS.map((f) => (
            <Pressable
              key={f.label}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === f.kind }}
              onPress={() => setFilter(f.kind)}
              style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, filter === f.kind && styles.cardSelected]}>
              <Text>{f.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.h2}>Closest to you</Text>
        {shown.length === 0 && (
          <Text style={styles.muted}>
            Nothing found within about 5 km. OpenStreetMap coverage varies by area; try “Search in Maps”.
          </Text>
        )}
        {shown.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityState={{ selected: p.id === selected?.id }}
            onPress={() => setSelectedId(p.id)}
            style={[styles.card, styles.row, { gap: 12 }, p.id === selected?.id && styles.cardSelected]}>
            <IconTile {...KIND_LOOK[p.kind]} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700" }}>{p.name}</Text>
              <Text style={styles.muted}>
                {kindLabel(p.kind)}
                {p.address ? ` · ${p.address}` : ""}
              </Text>
            </View>
            <Text style={{ fontWeight: "700", color: C.softInk }}>{formatDistance(p.distanceM)}</Text>
          </Pressable>
        ))}

        {selected && (
          <View style={{ marginTop: 8 }}>
            <Button title={picking ? "Use this place" : "Schedule a visit here"} onPress={choose} />
            {selected.phone ? <Button title={`Call · ${selected.phone}`} secondary onPress={() => openSystemMaps(telUrl(selected.phone!))} /> : null}
            <Button
              title="Visit Maps for more details"
              secondary
              onPress={() => openSystemMaps(Platform.OS === "ios" ? appleMapsUrl(selected) : googleMapsUrl(selected))}
            />
            <Text style={[styles.muted, { fontSize: 12 }]}>
              Maps shows the phone number, website, hours and route. miji can’t book for you, so call or visit, then save the confirmed time.
            </Text>
          </View>
        )}
        {/* With a place selected, "Visit Maps for more details" already opens Maps; this is only for an empty list. */}
        {!selected ? <Button title="Search in Maps instead" secondary onPress={() => openSystemMaps(searchUrl())} /> : null}
        <Text style={[styles.muted, { marginTop: 8, fontSize: 12 }]}>Places from OpenStreetMap contributors.</Text>
      </ScrollView>
      {/* A visit scheduled from here closes back onto this page. */}
      <SavedToast />
    </View>
  );
}
