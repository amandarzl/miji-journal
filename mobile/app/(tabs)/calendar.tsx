import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { fetchAppointments } from "@/src/features/calendar/api";
import { syncReminders } from "@/src/features/calendar/reminders";
import { appointmentsOn, daysInMonthGrid, upcomingAppointments, type Appointment } from "@/src/features/calendar/logic";
import { dateKey } from "@/src/features/care/logic";
import { openInMaps } from "@/src/features/places/openInMaps";
import { usePets } from "@/src/features/pets/PetProvider";
import { Button, ErrorText, LoadError, styles } from "@/src/ui";
import { useTimeOf } from "@/src/features/settings/prefs";

const dayOf = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

/** Tap opens the details modal (read, edit, complete, cancel, delete). */
function AppointmentCard({ a }: { a: Appointment }) {
  const timeOf = useTimeOf();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.title}, ${timeOf(a.start_time)}. Open details`}
      onPress={() => router.push({ pathname: "/appointment-details", params: { id: a.id } })}
      style={[styles.card, a.status !== "scheduled" && { opacity: 0.6 }]}>
      <Text style={{ fontWeight: "600" }}>
        {a.title}
        {a.status === "completed" ? "  ✓ done" : a.status === "cancelled" ? "  (cancelled)" : ""}
      </Text>
      <Text style={styles.muted}>{timeOf(a.start_time)}</Text>
      {a.place_name ? (
        <Text>
          📍 {a.place_name}
          {a.place_address ? ` · ${a.place_address}` : ""}
        </Text>
      ) : null}
      {a.place_lat != null && a.place_lon != null ? (
        <View style={{ alignItems: "flex-start" }}>
          <Button title="Open in Maps" secondary onPress={() => openInMaps({ lat: a.place_lat!, lon: a.place_lon!, name: a.place_name ?? undefined, address: a.place_address ?? undefined })} />
        </View>
      ) : null}
    </Pressable>
  );
}

export default function CalendarScreen() {
  const { pet, error: petsError, retry } = usePets();
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => dateKey(new Date()));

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
    return (
      <View style={styles.screen}>
        <Text>Add a pet first.</Text>
      </View>
    );
  }

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const marked = new Set(items.filter((a) => a.status !== "cancelled").map((a) => dateKey(new Date(a.start_time))));
  const dayItems = appointmentsOn(items, selected);
  const upcoming = upcomingAppointments(items);
  const shift = (n: number) => setCursor(new Date(year, month + n, 1));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text style={styles.h1}>{pet.name}’s calendar</Text>
        <Button title="Pet stores" secondary onPress={() => router.push("/places")} />
      </View>
      <ErrorText>{error}</ErrorText>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Button title="‹" secondary onPress={() => shift(-1)} />
        <Text style={{ fontWeight: "700" }}>{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
        <Button title="›" secondary onPress={() => shift(1)} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={{ width: "14.28%", textAlign: "center", fontWeight: "700" }}>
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
              accessibilityLabel={`${key}${marked.has(key) ? ", has appointments" : ""}`}
              accessibilityState={{ selected: isSel }}
              onPress={() => setSelected(key)}
              style={{ width: "14.28%", height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: isSel ? "#2f6f55" : "transparent" }}>
              <Text style={{ color: isSel ? "#fff" : undefined }}>{day}</Text>
              {marked.has(key) && <Text style={{ fontSize: 8, color: isSel ? "#fff" : "#2f6f55" }}>●</Text>}
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text style={styles.h2}>{new Date(`${selected}T12:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
        <Text style={styles.muted}>
          {dayItems.filter((a) => a.status !== "cancelled").length} {dayItems.filter((a) => a.status !== "cancelled").length === 1 ? "item" : "items"}
        </Text>
      </View>
      {dayItems.length === 0 && <Text style={styles.muted}>Nothing scheduled.</Text>}
      {dayItems.map((a) => (
        <AppointmentCard key={a.id} a={a} />
      ))}
      <Button title="Add appointment" onPress={() => router.push({ pathname: "/appointment", params: { date: selected } })} />

      <Text style={styles.h2}>Coming up</Text>
      {upcoming.length === 0 ? <Text style={styles.muted}>No upcoming appointments for {pet.name}.</Text> : null}
      {upcoming.map((a, i) => (
        <View key={a.id}>
          {i === 0 || dateKey(new Date(upcoming[i - 1].start_time)) !== dateKey(new Date(a.start_time)) ? (
            <Text style={styles.muted}>{dayOf(a.start_time)}</Text>
          ) : null}
          <AppointmentCard a={a} />
        </View>
      ))}
    </ScrollView>
  );
}
