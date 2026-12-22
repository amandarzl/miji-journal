import { Image } from "react-native";

import { Text, View } from "@/components/Themed";

/** A round pet photo, or the pet's first letter when there is no photo yet. */
export function PetAvatar({ url, name, size = 48 }: { url?: string | null; name: string; size?: number }) {
  if (url) {
    return <Image source={{ uri: url }} accessibilityLabel={`${name}’s photo`} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#8883" }} />;
  }
  return (
    <View
      accessibilityLabel={`${name}, no photo yet`}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: "#8886", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.42, fontWeight: "700" }}>{name.trim().charAt(0).toUpperCase() || "?"}</Text>
    </View>
  );
}
