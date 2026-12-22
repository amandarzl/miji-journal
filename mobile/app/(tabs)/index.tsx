import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { fetchAppointments } from "@/src/features/calendar/api";
import type { Appointment } from "@/src/features/calendar/logic";
import { useCare } from "@/src/features/care/useCare";
import { CARE_CATEGORIES, amountLabel, dateKey, goalsMet, streak, totalsForDay, type GoalKey } from "@/src/features/care/logic";
import { greetingLine, todayTimeline } from "@/src/features/home/logic";
import { ageLabel } from "@/src/features/pets/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { PetAvatar } from "@/src/PetAvatar";
import { useProfile } from "@/src/features/profile/ProfileProvider";
import { LoadError, Button, ErrorText, styles } from "@/src/ui";
import { usePrefs, useTimeOf } from "@/src/features/settings/prefs";

const GOAL_ROWS: { key: GoalKey; label: string; category: "walk" | "meal" | "sleep" }[] = [
  { key: "activity", label: "Activity", category: "walk" },
  { key: "meals", label: "Meals", category: "meal" },
  { key: "sleep", label: "Sleep", category: "sleep" },
];


export default function Home() {
  const timeOf = useTimeOf();
  const { prefs } = usePrefs();
  const { profile } = useProfile();
  const { session } = useAuth();
  const { pet, pets, select, loading: petsLoading, error: petsError, retry } = usePets();
  const { logs, goals, coins, loading, error } = useCare();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [switching, setSwitching] = useState(false);

  // Appointments feed the "Today" timeline; reload whenever Home regains focus or the pet changes.
  useFocusEffect(
    useCallback(() => {
      if (!pet) return;
      fetchAppointments(pet.id)
        .then(setAppointments)
        .catch(() => setAppointments([]));
    }, [pet]),
  );

  if (petsLoading || loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Welcome to miji</Text>
        <Text style={[styles.muted, { marginBottom: 12 }]}>Add your first pet to start a care journal.</Text>
        <Button title="Add a pet" onPress={() => router.push("/pet-form")} />
      </View>
    );
  }

  const now = new Date();
  const today = dateKey(now);
  const totals = totalsForDay(logs, today);
  const met = goalsMet(totals, goals);
  const meta = session?.user.user_metadata as { full_name?: string; name?: string } | undefined;
  const timeline = todayTimeline(logs, appointments, now, prefs.weightUnit);
  const age = ageLabel(pet.date_of_birth);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.muted}>{now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
          <Text style={styles.h1}>{greetingLine(now.getHours(), profile?.full_name ?? meta?.full_name ?? meta?.name)}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${coins} coins, open the room`} onPress={() => router.navigate("/room")}>
          <Text>🪙 {coins}</Text>
        </Pressable>
      </View>
      <ErrorText>{error}</ErrorText>

      <Pressable accessibilityRole="button" onPress={() => router.navigate("/pets")} style={[styles.card, { marginTop: 8 }]}>
        <View style={[styles.row, { backgroundColor: "transparent" }]}>
          <PetAvatar url={pet.avatar_url} name={pet.name} size={48} />
          <View style={{ flex: 1, backgroundColor: "transparent" }}>
            <Text style={{ fontWeight: "700", fontSize: 18 }}>{pet.name}</Text>
            <Text style={styles.muted}>{[pet.breed ?? pet.species, age].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
      </Pressable>
      <Button title="Switch pet" secondary onPress={() => setSwitching(true)} />

      <Text style={styles.h2}>
        Daily care · {met} of 3 goals met · 🔥 {streak(logs)}-day streak
      </Text>
      {GOAL_ROWS.map(({ key, label, category }) => (
        <Pressable
          key={key}
          style={styles.card}
          accessibilityRole="button"
          accessibilityLabel={`Log ${label}`}
          onPress={() => router.push({ pathname: "/log", params: { category } })}>
          <Text style={{ fontWeight: "600" }}>{label}</Text>
          <Text>
            {amountLabel(category, totals[key]) || "0"} of {amountLabel(category, goals[key])}
            {totals[key] >= goals[key] ? "  ✓" : ""}
          </Text>
        </Pressable>
      ))}
      <Button title="Edit daily goals" secondary onPress={() => router.push("/goals")} />

      <Text style={styles.h2}>Quick log</Text>
      <View style={[styles.row, { flexWrap: "wrap" }]}>
        {CARE_CATEGORIES.map((c) => (
          <Button key={c.key} title={c.label} secondary onPress={() => router.push({ pathname: "/log", params: { category: c.key } })} />
        ))}
      </View>

      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text style={styles.h2}>Today</Text>
        <Pressable accessibilityRole="button" onPress={() => router.navigate("/calendar")}>
          <Text style={{ color: "#2f6f55", fontWeight: "600" }}>See schedule</Text>
        </Pressable>
      </View>
      {timeline.length === 0 && <Text style={styles.muted}>Nothing logged or scheduled for {pet.name} today.</Text>}
      {timeline.map((entry) => (
        <View key={entry.id} style={styles.card}>
          <Text style={{ fontWeight: "600" }}>
            {entry.kind === "appointment" ? "📅 " : ""}
            {entry.title}
          </Text>
          <Text style={styles.muted}>
            {timeOf(entry.at)}
            {entry.detail ? ` · ${entry.detail}` : ""}
          </Text>
        </View>
      ))}

      <Pressable accessibilityRole="button" onPress={() => router.navigate("/room")} style={[styles.card, { marginTop: 12 }]}>
        <Text style={{ fontWeight: "600" }}>{pet.name}’s room</Text>
        <Text style={styles.muted}>Use your coins to unlock cushions, rugs and plants.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push("/places")} style={styles.card}>
        <Text style={{ fontWeight: "600" }}>📍 Nearby pet stores</Text>
        <Text style={styles.muted}>Find supplies and plan a store visit.</Text>
      </Pressable>

      <Modal visible={switching} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSwitching(false)}>
        <View style={styles.screen}>
          <Text style={styles.h1}>Switch pet</Text>
          <Text style={[styles.muted, { marginBottom: 12 }]}>Choose whose care and room you want to see.</Text>
          {pets.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityState={{ selected: p.id === pet.id }}
              onPress={() => {
                select(p.id);
                setSwitching(false);
              }}
              style={[styles.card, p.id === pet.id && { borderColor: "#2f6f55", borderWidth: 2 }]}>
              <Text style={{ fontWeight: "600" }}>
                {p.name}
                {p.id === pet.id ? "  ✓" : ""}
              </Text>
              <Text style={styles.muted}>{[p.breed ?? p.species, ageLabel(p.date_of_birth)].filter(Boolean).join(" · ")}</Text>
            </Pressable>
          ))}
          <Button
            title="Add a pet"
            secondary
            onPress={() => {
              setSwitching(false);
              router.push("/pet-form");
            }}
          />
          <Button title="Close" onPress={() => setSwitching(false)} />
        </View>
      </Modal>
    </ScrollView>
  );
}
