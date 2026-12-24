import { Image } from "react-native";

import { Text, View } from "@/components/Themed";
import { C } from "@/src/theme";

/** A pet photo, or the pet's first letter when there is no photo yet. Round unless a corner radius is given. */
export function PetAvatar({ url, name, size = 48, radius = size / 2 }: { url?: string | null; name: string; size?: number; radius?: number }) {
  if (url) {
    return <Image source={{ uri: url }} accessibilityLabel={`${name}’s photo`} style={{ width: size, height: size, borderRadius: radius, backgroundColor: C.avatar }} />;
  }
  return (
    <View
      accessibilityLabel={`${name}, no photo yet`}
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: C.avatar, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.42, fontWeight: "700", color: "#72512f" }}>{name.trim().charAt(0).toUpperCase() || "?"}</Text>
    </View>
  );
}
