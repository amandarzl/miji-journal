import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { clock } from "@/src/features/moments/Attachments";
import { C, themed } from "@/src/theme";

const SLOTS = 48;
const CORAL = "#f2956f"; // the recording colour

/** Metering comes in decibels, -160 (silence) to 0 (loudest). Speech sits in the top 50. */
const height = (db: number) => 4 + Math.round(Math.min(1, Math.max(0, (db + 50) / 50)) * 20);

/** Stands where the toolbar was while a voice note is recorded: stop, the sound so far, and the time. */
export function RecordingBar({ millis, metering, onStop }: { millis: number; metering?: number; onStop: () => void }) {
  const [heard, setHeard] = useState<{ at: number; levels: number[] }>({ at: 0, levels: [] });
  // One bar for each new reading; the newest is on the right.
  if (millis !== heard.at) setHeard({ at: millis, levels: [...heard.levels, height(metering ?? -160)].slice(-SLOTS) });

  return (
    <View style={bar.box}>
      <Pressable accessibilityRole="button" accessibilityLabel="Stop recording" onPress={onStop} style={bar.stop}>
        <View style={bar.square} />
      </Pressable>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={bar.wave}>
        {Array.from({ length: SLOTS }, (_, i) => {
          const level = heard.levels[i - (SLOTS - heard.levels.length)];
          // Silence is a row of dots that fades out to the left.
          return <View key={i} style={[bar.tick, level ? { height: level } : { opacity: 0.25 + (0.6 * i) / SLOTS }]} />;
        })}
      </View>
      <Text accessibilityLiveRegion="none" style={bar.time}>
        {clock(millis / 1000)}
      </Text>
    </View>
  );
}

const bar = themed(() => StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 12, height: 56, paddingLeft: 8, paddingRight: 16, borderRadius: 28, borderWidth: 1, borderColor: C.inputLine, backgroundColor: C.card },
  stop: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: CORAL },
  square: { width: 14, height: 14, borderRadius: 3, backgroundColor: C.ink },
  wave: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 28, overflow: "hidden", backgroundColor: "transparent" },
  tick: { width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: CORAL },
  time: { fontSize: 15, minWidth: 36, textAlign: "right" },
}));
