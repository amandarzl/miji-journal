import { router, useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { fetchAppointments } from "@/src/features/calendar/api";
import type { Appointment } from "@/src/features/calendar/logic";
import { useCare } from "@/src/features/care/useCare";
import { CARE_CATEGORIES, dateKey, duration, goalsMet, streak, totalsForDay, type GoalKey } from "@/src/features/care/logic";
import { greetingLine, todayTimeline } from "@/src/features/home/logic";
import { ageLabel } from "@/src/features/pets/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { Icon } from "@/src/Icon";
import { SwitchPetSheet } from "@/src/features/pets/SwitchPetSheet";
import { PetAvatar } from "@/src/PetAvatar";
import { C, CARE_COLORS, SHADOW } from "@/src/theme";
import { useProfile } from "@/src/features/profile/ProfileProvider";
import { LoadError, Button, CoinBadge, ErrorText, IconTile, styles } from "@/src/ui";
import { usePrefs, useTimeOf } from "@/src/features/settings/prefs";

const GOAL_ROWS: { key: GoalKey; label: string; category: "walk" | "meal" | "sleep" }[] = [
  { key: "activity", label: "Activity", category: "walk" },
  { key: "meals", label: "Meals", category: "meal" },
  { key: "sleep", label: "Sleep", category: "sleep" },
];

function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={home.link}>
      <Text style={home.linkText}>{title}</Text>
    </Pressable>
  );
}

export default function Home() {
  const timeOf = useTimeOf();
  const { prefs } = usePrefs();
  const { profile } = useProfile();
  const { session } = useAuth();
  const { pet, loading: petsLoading, error: petsError, retry } = usePets();
  const { logs, goals, coins, loading, error } = useCare();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [switching, setSwitching] = useState(false);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();

  // Appointments feed the "Today" timeline; reload whenever Home regains focus or the pet changes.
  useFocusEffect(
    useCallback(() => {
      if (!pet) return;
      fetchAppointments(pet.id)
        .then(setAppointments)
        .catch(() => setAppointments([]));
    }, [pet]),
  );

  if (petsLoading || loading) return <ActivityIndicator color={C.green} style={{ marginTop: insets.top + 40 }} />;

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.h1}>Welcome to miji</Text>
        <Text style={[styles.muted, { marginBottom: 12 }]}>Add your first pet to start a care journal.</Text>
        <Button title="Add a pet" onPress={() => router.push("/pet-form")} />
        <Button title="Settings" secondary onPress={() => router.push("/settings")} />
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
    <>
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={[home.header, { paddingTop: insets.top + 20 }]}>
          {/* Keeps the area above the header green when the page is pulled down. */}
          <View style={home.headerOverscroll} />
          <View style={home.headerRingClip}>
            <View style={home.headerRing} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={home.date}>{now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
            <Text style={home.greeting}>{greetingLine(now.getHours(), profile?.full_name ?? meta?.full_name ?? meta?.name)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${coins} coins, open the room`} onPress={() => router.navigate("/room")}>
            <CoinBadge coins={coins} />
          </Pressable>
        </View>

        <View style={home.body}>
          <View style={home.petCard}>
            <Pressable accessibilityRole="button" accessibilityLabel="Switch pet" onPress={() => setSwitching(true)}>
              <PetAvatar url={pet.avatar_url} name={pet.name} size={76} radius={24} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Open ${pet.name}’s profile`} onPress={() => router.navigate("/pets")} style={[styles.row, { justifyContent: "space-between" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={home.petName}>{pet.name}</Text>
                  <Text style={styles.muted}>{[pet.breed ?? pet.species, age].filter(Boolean).join(" · ")}</Text>
                </View>
                <View style={home.round}>
                  <Icon name="next" size={20} color={C.muted} />
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setSwitching(true)} style={[home.link, styles.row, { gap: 4, alignSelf: "flex-start" }]}>
                <Text style={{ color: C.greenText, fontWeight: "700" }}>Switch pet</Text>
                <Icon name="down" size={16} color={C.greenText} />
              </Pressable>
            </View>
          </View>
          <ErrorText>{error}</ErrorText>

          <Text style={home.eyebrow}>Daily care</Text>
          <View style={home.sectionHead}>
            <Text style={home.h2}>How {pet.name} is doing</Text>
            <Text style={home.linkText}>{met} of 3 goals met</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            {GOAL_ROWS.map(({ key, label, category }) => {
              const current = totals[key];
              const goal = goals[key];
              const amount = (n: number) => (key === "meals" ? String(n) : duration(n));
              return (
                <Pressable
                  key={key}
                  style={home.metric}
                  accessibilityRole="button"
                  accessibilityLabel={`Log ${label}: ${amount(current)} of ${amount(goal)}`}
                  onPress={() => router.push({ pathname: "/log", params: { category } })}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: C.inkSoft }}>{key === "meals" ? `${current} / ${goal}` : duration(current)}</Text>
                  <Text style={[styles.muted, { fontSize: 13, fontWeight: "500", marginTop: 2 }]}>{label}</Text>
                  {key === "meals" ? null : <Text style={[styles.muted, { fontSize: 12 }]}>of {duration(goal)}</Text>}
                  <View style={{ flexGrow: 1 }} />
                  <View style={home.track}>
                    <View style={[home.fill, { width: `${goal > 0 ? Math.min(100, (current / goal) * 100) : 0}%` }]} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={home.sectionHead}>
            <Text style={styles.muted}>🔥 {streak(logs)}-day streak</Text>
            <TextLink title="Edit daily goals" onPress={() => router.push("/goals")} />
          </View>

          <View style={[home.sectionHead, home.section]}>
            <Text style={home.h2}>Quick log</Text>
            <TextLink title="Add entry" onPress={() => router.push("/log")} />
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {CARE_CATEGORIES.map((c) => (
              <Pressable
                key={c.key}
                accessibilityRole="button"
                accessibilityLabel={`Log ${c.label}`}
                onPress={() => router.push({ pathname: "/log", params: { category: c.key } })}
                style={home.quick}>
                <IconTile icon={c.key} {...CARE_COLORS[c.key]} size={40} />
                <Text numberOfLines={1} style={[styles.muted, { fontSize: 13, fontWeight: "600" }]}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={[home.sectionHead, home.section]}>
            <Text style={home.h2}>Today</Text>
            <TextLink title="See schedule" onPress={() => router.navigate("/calendar")} />
          </View>
          <View style={home.timeline}>
            {timeline.length === 0 && <Text style={[styles.muted, { paddingVertical: 16 }]}>Nothing logged or scheduled for {pet.name} today.</Text>}
            {timeline.map((entry, i) => {
              const colors = CARE_COLORS[entry.category ?? "weight"];
              return (
                <View key={entry.id} style={[home.event, i > 0 && { borderTopWidth: 1, borderTopColor: C.progressTrack }]}>
                  <IconTile icon={entry.kind === "appointment" ? "calendar" : (entry.category ?? "journal")} {...colors} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.row}>
                      <Text style={{ flexShrink: 1, fontWeight: "600", color: C.inkSoft }}>{entry.title}</Text>
                      {entry.done ? (
                        <View accessibilityLabel="Done" style={home.done}>
                          <Icon name="check" size={11} color="#fff" />
                        </View>
                      ) : null}
                    </View>
                    {entry.detail ? (
                      <Text numberOfLines={2} style={[styles.muted, { fontSize: 13, marginTop: 2 }]}>
                        {entry.detail}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.muted, { fontSize: 12, fontWeight: "600" }]}>{timeOf(entry.at)}</Text>
                </View>
              );
            })}
          </View>

          <Pressable accessibilityRole="button" onPress={() => router.navigate("/room")} style={home.roomCard}>
            <View style={home.roomCircle} />
            <Text style={[home.eyebrow, { marginTop: 0, color: "#49664a" }]}>{pet.name}’s room</Text>
            <Text style={{ marginTop: 6, fontSize: 18, fontWeight: "600", color: C.greenText }}>Make {pet.name}’s room your own</Text>
            <Text style={{ marginTop: 6, color: "#49664a" }}>Use {pet.name}’s coins to unlock cushions, rugs and plants.</Text>
          </Pressable>
          {TAG_FINDER ? (
            <Pressable accessibilityRole="button" accessibilityHint={TAG_FINDER.hint} onPress={openTagFinder} style={[home.stores, { backgroundColor: CARE_COLORS.weight.bg }]}>
              <IconTile icon="pets" bg={C.card} ink={CARE_COLORS.weight.ink} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700" }}>Find my pet</Text>
                <Text style={{ color: C.inkSoft }}>See {pet.name}’s tag in {TAG_FINDER.text}</Text>
              </View>
              <Icon name="next" size={20} color={C.inkSoft} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => router.push("/places")} style={home.stores}>
            <IconTile icon="pin" bg={C.card} ink="#72512f" size={48} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700" }}>Nearby pet stores</Text>
              <Text style={{ color: C.sandInk }}>Find supplies and plan a store visit.</Text>
            </View>
            <Icon name="next" size={20} color={C.sandInk} />
          </Pressable>
        </View>
      </ScrollView>

      <SwitchPetSheet visible={switching} onClose={() => setSwitching(false)} />
    </>
  );
}

/** The phone's own app for finding a Bluetooth tag; none on the web. These apps do not share a tag's location with miji, so the card only opens them. */
const TAG_FINDER = Platform.select({
  ios: {
    text: "Find My. For alerts, choose the tag there and turn on Notify When Left Behind.",
    hint: "Opens the Find My app",
    url: "findmy://items",
    failed: ["Couldn’t open Find My", "Open the Find My app from your Home Screen, then tap Items."],
  },
  android: {
    text: "Google’s Find Hub.",
    hint: "Opens Find Hub in the Play Store",
    // The store page works whether or not Find Hub is installed: it shows Open or Install.
    url: "https://play.google.com/store/apps/details?id=com.google.android.apps.adm",
    failed: ["Couldn’t open Find Hub", "Open the Find Hub app from your phone’s app list."],
  },
  default: null,
});

const openTagFinder = () => {
  if (TAG_FINDER) Linking.openURL(TAG_FINDER.url).catch(() => Alert.alert(TAG_FINDER.failed[0], TAG_FINDER.failed[1]));
};

const home = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.green, paddingHorizontal: 20, paddingBottom: 80 },
  headerOverscroll: { position: "absolute", left: 0, right: 0, top: -800, height: 801, backgroundColor: C.green },
  headerRingClip: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  headerRing: { position: "absolute", top: -64, right: -64, width: 224, height: 224, borderRadius: 112, borderWidth: 38, borderColor: "rgba(255, 255, 255, 0.05)" },
  date: { fontSize: 13, fontWeight: "500", letterSpacing: 0.4, textTransform: "uppercase", color: C.mint },
  greeting: { marginTop: 4, fontSize: 27, fontWeight: "600", letterSpacing: -1, color: "#fff" },
  body: { marginTop: -56, paddingHorizontal: 20 },
  petCard: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 28, backgroundColor: C.card, ...SHADOW.raised },
  petName: { fontSize: 22, fontWeight: "600", letterSpacing: -0.6 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#f2f3ef" },
  eyebrow: { marginTop: 28, fontSize: 12, fontWeight: "600", letterSpacing: 1.6, textTransform: "uppercase", color: C.muted },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  section: { marginTop: 16, marginBottom: 6 },
  h2: { flexShrink: 1, fontSize: 20, fontWeight: "600", letterSpacing: -0.5 },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontWeight: "600", color: C.link },
  metric: { flex: 1, padding: 12, borderRadius: 20, backgroundColor: C.card, ...SHADOW.soft },
  track: { marginTop: 12, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: C.progressTrack },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.progress },
  quick: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 14, borderRadius: 16, backgroundColor: C.card, ...SHADOW.soft },
  timeline: { paddingHorizontal: 16, borderRadius: 24, backgroundColor: C.card, ...SHADOW.soft },
  event: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16 },
  done: { width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#4e765f" },
  roomCard: { marginTop: 28, padding: 20, borderRadius: 24, overflow: "hidden", backgroundColor: "#e5edda" },
  roomCircle: { position: "absolute", right: -32, bottom: -48, width: 128, height: 128, borderRadius: 64, backgroundColor: "rgba(183, 210, 154, 0.4)" },
  stores: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14, padding: 16, borderRadius: 24, backgroundColor: C.sand },
});
