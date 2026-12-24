import { View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import type { PlaceWithDistance } from "./logic";

type Props = {
  origin: { lat: number; lon: number };
  places: PlaceWithDistance[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function PlacesMap({ origin, places, selectedId, onSelect }: Props) {
  return (
    <View style={{ height: 260, borderRadius: 26, overflow: "hidden", borderWidth: 1, borderColor: "#d5e0d1" }}>
      <MapView
        style={{ flex: 1 }}
        showsUserLocation
        region={{ latitude: origin.lat, longitude: origin.lon, latitudeDelta: 0.07, longitudeDelta: 0.07 }}
        accessibilityLabel="Map of nearby pet stores and vets">
        {places.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lon }}
            title={p.name}
            description={p.address || undefined}
            pinColor={p.id === selectedId ? "green" : p.kind === "vet" ? "blue" : "red"}
            onPress={() => onSelect(p.id)}
          />
        ))}
      </MapView>
    </View>
  );
}
