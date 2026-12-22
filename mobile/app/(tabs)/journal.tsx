import { router } from "expo-router";
import { Alert, Pressable, SectionList } from "react-native";

import { Text, View } from "@/components/Themed";
import { deleteLog } from "@/src/features/care/api";
import { amountLabel, duration, groupByDay, streak, weekDots, CARE_CATEGORIES } from "@/src/features/care/logic";
import { useCare } from "@/src/features/care/useCare";
import { usePets } from "@/src/features/pets/PetProvider";
import { usePrefs, useTimeOf } from "@/src/features/settings/prefs";
import { Button, ErrorText, LoadError, styles } from "@/src/ui";

const labelFor = (category: string) => CARE_CATEGORIES.find((c) => c.key === category)?.label ?? category;

export default function Journal() {
  const timeOf = useTimeOf();
  const { prefs } = usePrefs();
  const { pet, error: petsError, retry } = usePets();
  const { logs, goals, loading, error, reload } = useCare();

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return (
      <View style={styles.screen}>
        <Text>Add a pet first.</Text>
      </View>
    );
  }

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
      ListHeaderComponent={
        <View>
          <Text style={styles.h1}>{pet.name}’s journal</Text>
          <Text style={styles.muted}>🔥 {streak(logs)}-day streak</Text>
          <View style={[styles.row, { marginVertical: 8 }]} accessibilityLabel="Last 7 days">
            {weekDots(logs).map((d) => (
              <View
                key={d.day}
                accessibilityLabel={`${d.day}: ${d.done ? "logged" : "nothing logged"}`}
                style={{
                  flex: 1,
                  height: 32,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: d.done ? "#2f6f55" : "transparent",
                  borderWidth: d.isToday && !d.done ? 2 : 1,
                  borderColor: d.isToday ? "#2f6f55" : "#8886",
                }}>
                <Text style={{ fontSize: 12, color: d.done ? "#fff" : undefined }}>{d.done ? "✓" : d.label}</Text>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Care settings" onPress={() => router.push("/goals")} style={styles.card}>
            <Text style={{ fontWeight: "600" }}>Care settings</Text>
            <Text style={styles.muted}>
              {duration(goals.activity)} activity · {amountLabel("meal", goals.meals)} · {duration(goals.sleep)} sleep
            </Text>
          </Pressable>
          <ErrorText>{error}</ErrorText>
          <Button title="Add entry" onPress={() => router.push("/log")} />
        </View>
      }
      ListEmptyComponent={<Text style={[styles.muted, { marginTop: 16 }]}>No entries yet. Log a walk or meal to start.</Text>}
      renderSectionHeader={({ section }) => <Text style={styles.h2}>{section.title}</Text>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityHint="Tap to edit, long press to delete"
          onPress={() => router.push({ pathname: "/log", params: { id: item.id } })}
          onLongPress={() => confirmDelete(item.id)}
          style={styles.card}>
          <Text style={{ fontWeight: "600" }}>
            {labelFor(item.category)}
            {item.amount != null ? ` · ${amountLabel(item.category, item.amount, prefs.weightUnit)}` : ""}
          </Text>
          <Text style={styles.muted}>{timeOf(item.logged_at)}</Text>
          {item.notes ? <Text style={{ marginTop: 4 }}>{item.notes}</Text> : null}
        </Pressable>
      )}
    />
  );
}
