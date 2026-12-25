import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { addAppointment, fetchAppointment, updateAppointment } from "@/src/features/calendar/api";
import {
  durationMinutes,
  parseLocalDateTime,
  parseReminderMinutes,
  toDateInput,
  toTimeInput,
} from "@/src/features/calendar/logic";
import { ensureNotificationPermission } from "@/src/features/calendar/reminders";
import { dateKey } from "@/src/features/care/logic";
import { petDetailRows } from "@/src/features/pets/logic";
import { kindLabel, servicesFor, type Place } from "@/src/features/places/logic";
import { takePickedPlace } from "@/src/features/places/picker";
import { usePets } from "@/src/features/pets/PetProvider";
import { DateField } from "@/src/DateField";
import { DurationField } from "@/src/DurationField";
import { usePrefs } from "@/src/features/settings/prefs";
import { Button, ErrorText, Field, styles } from "@/src/ui";
import { announceSaved } from "@/src/Toast";
import { useTheme } from "@/src/theme";

const SAVED_PLACE_ID = "saved"; // a place that came from the stored appointment, not from the map

/** New appointment, or edit an existing one when opened with ?id=<appointmentId>. */
export default function AppointmentForm() {
  useTheme();
  const { pet, pets } = usePets();
  const { prefs } = usePrefs();
  const params = useLocalSearchParams<{ date?: string; id?: string; title?: string }>();
  const editingId = params.id;
  const [title, setTitle] = useState(params.title?.trim() || "Vet checkup");
  const [date, setDate] = useState(params.date ?? dateKey(new Date()));
  const [time, setTime] = useState("10:00");
  const [minutes, setMinutes] = useState(60); // appointment length, in minutes
  const [remind, setRemind] = useState(prefs.reminderMinutes ?? 0); // new appointments start from the default in Settings
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [notes, setNotes] = useState("");
  const [apptPetId, setApptPetId] = useState<string | null>(null); // editing: the pet this appointment belongs to
  const [loading, setLoading] = useState(Boolean(editingId));
  const [originalStart, setOriginalStart] = useState<number | null>(null); // editing: the stored start time

  // Editing: load the stored appointment into the form once.
  useEffect(() => {
    if (!editingId) return;
    let cancelled = false;
    fetchAppointment(editingId)
      .then((a) => {
        if (cancelled) return;
        if (!a) {
          setError("This appointment no longer exists.");
        } else {
          setTitle(a.title);
          setOriginalStart(new Date(a.start_time).getTime());
          setNotes(a.notes ?? "");
          setApptPetId(a.pet_id);
          setDate(toDateInput(a.start_time));
          setTime(toTimeInput(a.start_time));
          setMinutes(durationMinutes(a));
          setRemind(a.reminder_minutes ?? 0);
          setPlace(
            a.place_name && a.place_lat != null && a.place_lon != null
              ? { id: SAVED_PLACE_ID, name: a.place_name, kind: "pet_store", address: a.place_address ?? "", lat: a.place_lat, lon: a.place_lon, phone: a.place_phone, website: a.place_website }
              : null,
          );
        }
        setLoading(false);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingId]);

  // The Pet stores screen leaves its choice for us; take it when this form regains focus.
  useFocusEffect(
    useCallback(() => {
      const picked = takePickedPlace();
      if (picked) {
        setPlace(picked);
        setTitle((t) => (t === "Vet checkup" || t === "" ? (picked.kind === "vet" ? "Vet visit" : picked.kind === "groomer" ? "Grooming" : "Pet store visit") : t));
      }
    }, []),
  );

  if (!pet) return null;
  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const cardPet = (editingId && apptPetId ? pets.find((p) => p.id === apptPetId) : null) ?? pet;
  const cardRows = petDetailRows(cardPet, new Date(), prefs.weightUnit);

  const save = async () => {
    const start = parseLocalDateTime(date, time);
    const len = minutes;
    if (!title.trim()) return setError("Add a title.");
    if (!start) return setError("Use a real date (YYYY-MM-DD) and time (HH:MM, 24h).");
    // A new appointment can’t be in the past. When editing, only block moving it to a past time (its other details stay editable).
    if (start.getTime() <= Date.now() && !(editingId && originalStart !== null && start.getTime() === originalStart)) {
      return setError("That date and time has already passed. Pick a time in the future.");
    }
    if (!Number.isInteger(len) || len < 5 || len > 1440) return setError("Length must be between 5 minutes and 24 hours.");
    const reminderMinutes = parseReminderMinutes(String(remind));
    if (reminderMinutes === undefined) return setError("Reminder can be up to 7 days before (0 for none).");
    setBusy(true);
    const err = editingId
      ? await updateAppointment(editingId, { title, start, durationMinutes: len, reminderMinutes, place, notes })
      : await addAppointment({ petId: pet.id, title, start, durationMinutes: len, reminderMinutes, place, notes });
    if (err) {
      setBusy(false);
      return setError(err);
    }
    // Ask for notification permission only once the user actually wants a reminder.
    // (The calendar re-syncs reminders when it regains focus, which also reschedules an edited time.)
    const allowed = reminderMinutes === null ? true : await ensureNotificationPermission();
    setBusy(false);
    if (!allowed) {
      Alert.alert("Reminders are off", "The appointment was saved, but notifications are disabled for miji. Enable them in your phone settings to get reminders.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    announceSaved(editingId ? "Appointment updated" : "Appointment saved");
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>{editingId ? "Edit appointment" : `New appointment for ${pet.name}`}</Text>
      <View style={styles.card}>
        <Text style={{ fontWeight: "600", marginBottom: 4 }}>{cardPet.name}’s details</Text>
        {cardRows.length === 0 ? <Text style={styles.muted}>No details saved yet.</Text> : null}
        {cardRows.map((r) => (
          <Text key={r.label}>
            <Text style={styles.muted}>{r.label}: </Text>
            {r.value}
          </Text>
        ))}
        <View style={{ alignItems: "flex-start" }}>
          <Button title="Edit pet details" secondary onPress={() => router.push({ pathname: "/pet-form", params: { id: cardPet.id } })} />
        </View>
      </View>
      <Text style={styles.label}>What is the visit for?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {servicesFor(place?.kind ?? null).map((s) => (
          <Pressable
            key={s}
            accessibilityRole="button"
            accessibilityState={{ selected: title === s }}
            onPress={() => setTitle(s)}
            style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, title === s && styles.cardSelected]}>
            <Text>{s}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Text style={styles.label}>Place (optional)</Text>
      {place ? (
        <View style={styles.card}>
          <Text style={{ fontWeight: "600" }}>{place.name}</Text>
          <Text style={styles.muted}>
            {[place.id === SAVED_PLACE_ID ? "" : kindLabel(place.kind), place.address].filter(Boolean).join(" · ")}
          </Text>
          {place.phone ? <Text style={styles.muted}>Phone: {place.phone}</Text> : null}
          <Button title="Remove place" secondary onPress={() => setPlace(null)} />
        </View>
      ) : null}
      <Button title={place ? "Choose a different place" : "Choose a place on the map"} secondary onPress={() => router.push({ pathname: "/places", params: { pick: "1" } })} />
      <DateField label="Date" value={date} onChange={setDate} />
      <DateField label="Time" mode="time" value={time} onChange={setTime} />
      <DurationField label="How long is the visit?" value={minutes} onChange={setMinutes} />
      <DurationField label="Remind me before (0 and 0 = no reminder)" value={remind} onChange={setRemind} maxMinutes={10080} />
      <Field label="Notes for the clinic (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} placeholder="Symptoms, questions…" style={{ minHeight: 80, paddingTop: 10 }} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? "Saving…" : editingId ? "Save changes" : "Save appointment"} disabled={busy} onPress={save} />
    </ScrollView>
  );
}
