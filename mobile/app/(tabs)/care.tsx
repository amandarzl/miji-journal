import { router } from "expo-router";
import { Alert, Pressable, SectionList, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { deleteLog } from "@/src/features/care/api";
import { amountLabel, groupByDay, streak, streakRecord, weekDots, CARE_CATEGORIES } from "@/src/features/care/logic";
import { Flame } from "@/src/features/care/Flame";
import { useCare } from "@/src/features/care/useCare";
import { usePets } from "@/src/features/pets/PetProvider";
import { Icon } from "@/src/Icon";
import { C, CARE_COLORS, themed, useTheme } from "@/src/theme";
import { usePrefs, useTimeOf } from "@/src/features/settings/prefs";
import { ErrorText, IconButton, IconTile, LoadError, NoPet, PageHeader, styles } from "@/src/ui";

const labelFor = (category: string) => CARE_CATEGORIES.find((c) => c.key === category)?.label ?? category;

export default function Care() {
  useTheme();
  const timeOf = useTimeOf();
  const { prefs } = usePrefs();
  const { pet, error: petsError, retry } = usePets();
  const { logs, history, loading, error, reload } = useCare();

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return <NoPet title="Care" message="Add a pet to start tracking their care." onAdd={() => router.push("/pet-form")} />;
  }

  const days = streak(history);
  const record = streakRecord(history);
  const sections = groupByDay(logs).map((g) => ({ title: g.label, data: g.logs }));

  const confirmDelete = (id: string) =>
    Alert.alert("Delete entry?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deleteLog(id);
          if (err) Alert.alert("Could not delete", err);
          else reload();
        },
      },
    ]);

  return (
    <SectionList
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(l) => l.id}
      refreshing={loading}
      onRefresh={reload}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <View>
          <PageHeader
            eyebrow={`${pet.name}’s day to day`}
            title="Care"
            action={
              <View style={[styles.row, { gap: 10 }]}>
                <IconButton icon="settings" label="Care settings" onPress={() => router.push("/goals")} bg={C.card} />
                <IconButton icon="plus" label="Add entry" onPress={() => router.push("/log")} bg={C.green} ink="#fff" />
              </View>
            }
          />
          <View style={[care.streak, record.isNew && care.record]}>
            <View style={[styles.row, { justifyContent: "space-between" }]}>
              <View>
                <Text style={{ color: C.mint }}>Current streak</Text>
                <Text style={{ marginTop: 2, fontSize: 30, fontWeight: "600", color: "#fff" }}>
                  {days} {days === 1 ? "day" : "days"}
                </Text>
                {record.isNew ? (
                  <View style={care.recordTag}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#412402" }}>New longest streak!</Text>
                  </View>
                ) : (
                  <Text style={{ color: C.mint, fontSize: 13 }}>
                    Longest: {record.longest} {record.longest === 1 ? "day" : "days"}
                  </Text>
                )}
              </View>
              <View style={care.badge}>
                <Flame size={48} />
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 18 }} accessibilityLabel="Last 7 days">
              {weekDots(logs).map((d) => (
                <View
                  key={d.day}
                  accessibilityLabel={`${d.day}: ${d.done ? "logged" : "nothing logged"}`}
                  style={[care.dot, d.done && { backgroundColor: C.mint }, d.isToday && !d.done && { borderWidth: 2, borderColor: C.mint }]}>
                  {d.done ? <Icon name="check" size={15} color={C.greenText} /> : <Text style={{ fontSize: 12, fontWeight: "700", color: "rgba(255, 255, 255, 0.75)" }}>{d.label}</Text>}
                </View>
              ))}
            </View>
          </View>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.card}>
          <Text style={styles.muted}>No entries yet for {pet.name}. Log a walk or meal to start.</Text>
        </View>
      }
      renderSectionHeader={({ section }) => <Text style={[styles.eyebrow, { marginTop: 14, marginBottom: 8 }]}>{section.title}</Text>}
      renderItem={({ item }) => {
        const category = CARE_CATEGORIES.find((c) => c.key === item.category)?.key;
        return (
          <Pressable
            accessibilityHint="Tap to edit, long press to delete"
            onPress={() => router.push({ pathname: "/log", params: { id: item.id } })}
            onLongPress={() => confirmDelete(item.id)}
            style={[styles.card, { flexDirection: "row", gap: 12 }]}>
            <IconTile icon={category ?? "care"} {...CARE_COLORS[category ?? "walk"]} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600" }}>{labelFor(item.category)}</Text>
              {item.notes ? <Text style={[styles.muted, { marginTop: 2, lineHeight: 20 }]}>{item.notes}</Text> : null}
              <Text style={[styles.muted, { marginTop: 4, fontSize: 13, fontWeight: "500" }]}>
                {timeOf(item.logged_at)}
                {item.amount != null ? ` · ${amountLabel(item.category, item.amount, prefs.weightUnit)}` : ""}
              </Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const care = themed(() => StyleSheet.create({
  record: { borderWidth: 3, borderColor: "#ffc83d" },
  recordTag: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: "#ffc83d" },
  streak: { marginTop: 16, marginBottom: 10, padding: 20, borderRadius: 24, backgroundColor: C.green },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: "#fff4da" },
  dot: { flex: 1, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255, 255, 255, 0.1)" },
}));
