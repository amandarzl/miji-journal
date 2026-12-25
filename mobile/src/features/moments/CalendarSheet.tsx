// The Journal's full calendar: every month back to the first note, with a photo on the days that have one.
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { dateKey } from "@/src/features/care/logic";
import { fetchMoments, isVideo, type Moment } from "@/src/features/moments/api";
import { C, themed } from "@/src/theme";
import { ErrorText, IconButton, styles } from "@/src/ui";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

type Props = {
  petId: string;
  collectionId: string | null;
  title: string;
  /** Called with the tapped day, YYYY-MM-DD. */
  onPick: (day: string) => void;
  onClose: () => void;
};

export function CalendarSheet({ petId, collectionId, title, onPick, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [moments, setMoments] = useState<Moment[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchMoments(petId, 1000, collectionId)
      .then((r) => setMoments(r.moments))
      .catch((e: Error) => {
        setError(e.message);
        setMoments([]);
      });
  }, [petId, collectionId]);

  // Notes come newest first, so the first photo kept for a day is its latest.
  const days = new Map<string, string | null>();
  for (const m of moments ?? []) {
    const key = dateKey(new Date(m.created_at));
    if (!days.get(key)) days.set(key, m.urls.find((u) => u && !isVideo(u)) ?? null);
  }

  const now = new Date();
  const today = dateKey(now);
  const oldest = moments?.length ? new Date(moments[moments.length - 1].created_at) : now;
  // From this month back to the first note's month, and never fewer than two.
  const count = Math.max(2, (now.getFullYear() - oldest.getFullYear()) * 12 + now.getMonth() - oldest.getMonth() + 1);
  const months = Array.from({ length: count }, (_, back) => new Date(now.getFullYear(), now.getMonth() - back, 1));

  const month = (first: Date) => {
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const keys = Array.from({ length }, (_, i) => dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1)));
    const used = keys.filter((k) => days.has(k)).length;
    return (
      <View style={{ paddingTop: 24 }}>
        <View style={[styles.row, { justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 8 }]}>
          <Text style={[styles.h2, { marginTop: 0, marginBottom: 0 }]}>
            {first.toLocaleDateString(undefined, first.getFullYear() === now.getFullYear() ? { month: "long" } : { month: "long", year: "numeric" })}
          </Text>
          <Text style={styles.muted}>
            {used} {used === 1 ? "day" : "days"}
          </Text>
        </View>
        <View style={sheet.week}>
          {Array.from({ length: first.getDay() }, (_, i) => (
            <View key={`blank-${i}`} style={sheet.cell} />
          ))}
          {keys.map((key, i) => {
            const has = days.has(key);
            const photo = days.get(key);
            return (
              <View key={key} style={sheet.cell}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${first.toLocaleDateString(undefined, { month: "long" })} ${i + 1}${has ? ", has notes" : ""}`}
                  disabled={!has}
                  onPress={() => onPick(key)}
                  style={[sheet.day, has && { backgroundColor: C.selected }, key === today && sheet.today]}>
                  {photo ? (
                    <Image source={{ uri: photo }} style={sheet.photo} />
                  ) : (
                    <Text style={{ color: has ? C.greenText : key > today ? C.inputLine : C.muted, fontWeight: has ? "700" : "400" }}>{i + 1}</Text>
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.journal, paddingTop: insets.top }}>
        <View style={[styles.row, { justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 10 }]}>
          <Text style={[styles.h1, { flex: 1, marginBottom: 0 }]} numberOfLines={1}>
            {title}
          </Text>
          <IconButton icon="close" label="Close calendar" onPress={onClose} bg={C.card} />
        </View>
        <View style={[sheet.week, sheet.weekdays]}>
          {WEEKDAYS.map((d, i) => (
            <Text key={i} style={[styles.muted, { width: `${100 / 7}%`, textAlign: "center" }]}>
              {d}
            </Text>
          ))}
        </View>
        {error ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
            <ErrorText>{error}</ErrorText>
          </View>
        ) : null}
        {moments ? (
          <FlatList data={months} keyExtractor={dateKey} renderItem={({ item }) => month(item)} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} />
        ) : (
          <ActivityIndicator color={C.green} style={{ marginTop: 40 }} />
        )}
      </View>
    </Modal>
  );
}

const sheet = themed(() => StyleSheet.create({
  weekdays: { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  week: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8 },
  cell: { width: `${100 / 7}%`, height: 56, alignItems: "center", justifyContent: "center" },
  day: { width: 46, height: 46, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  today: { borderRadius: 23, borderColor: C.coin },
  photo: { width: "100%", height: "100%" },
}));
