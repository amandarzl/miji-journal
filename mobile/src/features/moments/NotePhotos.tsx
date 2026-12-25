import { useState } from "react";
import { StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { Media } from "@/src/features/moments/Media";
import { Viewer } from "@/src/features/moments/Viewer";
import { C, themed } from "@/src/theme";
import { styles } from "@/src/ui";

/** A note's photos and videos as small upright tiles, side by side. A tap shows them full screen. */
export function NotePhotos({ urls, label, onCrop }: { urls: (string | null)[]; label: string; onCrop?: (index: number, uri: string) => Promise<void> }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!urls.length) return null;
  const loaded = urls.filter((u): u is string => Boolean(u));
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {urls.map((url, i) => (
        <View key={i} style={grid.box}>
          {url ? (
            <Media url={url} label={urls.length > 1 ? `${label}, ${i + 1} of ${urls.length}` : label} onOpen={() => setOpen(loaded.indexOf(url))} />
          ) : (
            <Text style={[styles.muted, { fontSize: 12, textAlign: "center" }]}>Photo unavailable</Text>
          )}
        </View>
      ))}
      {open !== null ? <Viewer urls={loaded} index={open} onClose={() => setOpen(null)} onCrop={onCrop ? (i, uri) => onCrop(urls.indexOf(loaded[i]), uri) : undefined} /> : null}
    </View>
  );
}

const grid = themed(() => StyleSheet.create({
  box: { width: 104, aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: C.pill },
}));
