import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { fetchAppointments } from "@/src/features/calendar/api";
import { syncReminders } from "@/src/features/calendar/reminders";
import { appointmentsOn, daysInMonthGrid, upcomingAppointments, type Appointment } from "@/src/features/calendar/logic";
import { dateKey } from "@/src/features/care/logic";
import { openInMaps } from "@/src/features/places/openInMaps";
import { usePets } from "@/src/features/pets/PetProvider";
import { Button, ChoiceChips, ErrorText, IconButton, IconTile, LoadError, NoPet, PageHeader, styles } from "@/src/ui";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
import { useTimeOf } from "@/src/features/settings/prefs";
import { SavedToast } from "@/src/Toast";

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
] satisfies { key: string; label: string }[];
type Tab = (typeof TABS)[number]["key"];

const dayOf = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

/** Tap opens the details modal (read, edit, complete, cancel, delete). `soon` is the list look under the tabs, which also shows the day. */
function AppointmentCard({ a, soon }: { a: Appointment; soon?: boolean }) {
  const timeOf = useTimeOf();
  const cancelled = a.status === "cancelled";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.title}, ${timeOf(a.start_time)}${cancelled ? ", cancelled" : ""}. Open details`}
      onPress={() => router.push({ pathname: "/appointment-details", params: { id: a.id } })}
      style={[cal.item, { backgroundColor: cancelled ? C.line : soon && a.status === "scheduled" ? C.sand : C.pill }, a.status !== "scheduled" && { opacity: 0.7 }]}>
      <IconTile icon={a.status === "completed" ? "check" : a.place_name ? "pin" : "calendar"} bg={C.tile} ink={soon ? "#a46832" : C.greenText} />
      <View style={{ flex: 1 }}>
        <Text style={[{ fontWeight: "600" }, cancelled && { textDecorationLine: "line-through", color: C.muted }]}>
          {a.title}
          {a.status === "completed" ? " (done)" : ""}
        </Text>
        <Text style={{ marginTop: 2, color: soon ? C.sandInk : C.softInk }}>
          {soon ? `${dayOf(a.start_time)} · ` : ""}
          {timeOf(a.start_time)}
        </Text>
        {a.place_name ? (
          <Text style={{ color: soon ? C.sandInk : C.softInk }}>
            {a.place_name}
            {a.place_address ? ` · ${a.place_address}` : ""}
          </Text>
        ) : null}
        {a.place_lat != null && a.place_lon != null ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => openInMaps({ lat: a.place_lat!, lon: a.place_lon!, name: a.place_name ?? undefined, address: a.place_address ?? undefined })}
            style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontWeight: "700", color: C.greenText }}>Open in Maps</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function CalendarScreen() {
  useTheme();
  const { pet, error: petsError, retry } = usePets();
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => dateKey(new Date()));

  const [tab, setTab] = useState<Tab>("upcoming");

  const load = useCallback(async () => {
    if (!pet) return;
    try {
      const fetched = await fetchAppointments(pet.id);
      setItems(fetched);
      setError("");
      await syncReminders(fetched, pet.name).catch(() => {}); // reminders are best-effort; never block the calendar
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load appointments.");
    }
  }, [pet]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return <NoPet title="Calendar" message="Add a pet to plan their care." onAdd={() => router.push("/pet-form")} />;
  }

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const marked = new Set(items.filter((a) => a.status !== "cancelled").map((a) => dateKey(new Date(a.start_time))));
  const dayItems = appointmentsOn(items, selected);
  const count = dayItems.filter((a) => a.status !== "cancelled").length;
  const today = dateKey(new Date());
  // Upcoming is soonest first; finished and cancelled visits are newest first.
  const listed = tab === "upcoming" ? upcomingAppointments(items) : items.filter((a) => a.status === tab).reverse();
  const shift = (n: number) => setCursor(new Date(year, month + n, 1));

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader eyebrow={`${pet.name}’s care plan`} title="Calendar" action={<Button title="Pet stores" secondary onPress={() => router.push("/places")} />} />
        <ErrorText>{error}</ErrorText>
        <View style={cal.month}>
          <View style={[styles.row, { justifyContent: "space-between", marginBottom: 4 }]}>
            <IconButton icon="back" label="Previous month" onPress={() => shift(-1)} />
            <Text style={{ fontSize: 16, fontWeight: "700" }}>{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
            <IconButton icon="next" label="Next month" onPress={() => shift(1)} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 4 }}>
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <Text key={i} style={[styles.muted, { width: "14.28%", textAlign: "center", fontWeight: "700", marginBottom: 4 }]}>
                {d}
              </Text>
            ))}
            {daysInMonthGrid(year, month).map((day, i) => {
              if (day === null) return <View key={`b${i}`} style={{ width: "14.28%", height: 44 }} />;
              const key = dateKey(new Date(year, month, day));
              const isSel = key === selected;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${key}${key === today ? ", today" : ""}${marked.has(key) ? ", has appointments" : ""}`}
                  accessibilityState={{ selected: isSel }}
                  onPress={() => setSelected(key)}
                  style={{ width: "14.28%", height: 44, alignItems: "center", justifyContent: "center" }}>
                  <View style={[cal.day, key === today && { backgroundColor: C.pill }, isSel && { backgroundColor: C.green }]}>
                    <Text style={{ color: isSel ? "#fff" : C.muted, fontWeight: isSel || key === today ? "700" : "400" }}>{day}</Text>
                    {marked.has(key) ? <View style={[cal.mark, { backgroundColor: isSel ? C.coin : C.dayDot }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.row, { justifyContent: "space-between", marginTop: 24, marginBottom: 12 }]}>
          <Text style={[styles.h2, { flexShrink: 1, marginTop: 0, marginBottom: 0 }]}>{new Date(`${selected}T12:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
          <View style={cal.count}>
            <Text style={{ fontWeight: "700", color: C.greenText }}>
              {count} {count === 1 ? "item" : "items"}
            </Text>
          </View>
        </View>
        {dayItems.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.muted}>Nothing scheduled for {pet.name} on this day.</Text>
          </View>
        )}
        {dayItems.map((a) => (
          <AppointmentCard key={a.id} a={a} />
        ))}
        <Button title="Add appointment" onPress={() => router.push({ pathname: "/appointment", params: { date: selected } })} />

        <Text style={[styles.h2, { marginTop: 24, marginBottom: 12 }]}>Appointments</Text>
        <ChoiceChips options={TABS} value={tab} onChange={setTab} />
        {listed.length === 0 ? (
          <Text style={styles.muted}>
            No {tab} appointments for {pet.name}.
          </Text>
        ) : null}
        {listed.map((a) => (
          <AppointmentCard key={a.id} a={a} soon />
        ))}
      </ScrollView>
      <SavedToast />
    </View>
  );
}

const cal = themed(() => StyleSheet.create({
  month: { padding: 10, borderRadius: 24, backgroundColor: C.card, ...SHADOW.soft },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  mark: { position: "absolute", bottom: 4, width: 6, height: 6, borderRadius: 3 },
  count: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: C.countBg },
  item: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 22, marginBottom: 10 },
}));
