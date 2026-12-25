import { Image, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { C } from "@/src/theme";
import { styles } from "@/src/ui";

/** A note's photos as small upright tiles, side by side. */
export function NotePhotos({ urls, label }: { urls: (string | null)[]; label: string }) {
  if (!urls.length) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {urls.map((url, i) => (
        <View key={i} style={grid.box}>
          {url ? (
            <Image source={{ uri: url }} accessibilityLabel={urls.length > 1 ? `${label}, ${i + 1} of ${urls.length}` : label} style={{ width: "100%", height: "100%" }} />
          ) : (
            <Text style={[styles.muted, { fontSize: 12, textAlign: "center" }]}>Photo unavailable</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const grid = StyleSheet.create({
  box: { width: 104, aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: C.pill },
});
