import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Linking, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { deleteAppointment, fetchAppointment, setAppointmentStatus } from "@/src/features/calendar/api";
import { shareAppointmentText, shareAsCalendarFile } from "@/src/features/calendar/exportIcs";
import { petDetailRows } from "@/src/features/pets/logic";
import { durationMinutes, reminderLabel, reminderStatus, statusLabel, type Appointment } from "@/src/features/calendar/logic";
import { cancelReminder, notificationsAllowed } from "@/src/features/calendar/reminders";
import { duration } from "@/src/features/care/logic";
import { openInMaps } from "@/src/features/places/openInMaps";
import { telUrl } from "@/src/features/places/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { Button, ErrorText, styles } from "@/src/ui";
import { usePrefs, useTimeOf } from "@/src/features/settings/prefs";


function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.row, { justifyContent: "space-between", alignItems: "flex-start", paddingVertical: 6 }]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ fontWeight: "600", flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

/** Read, edit, complete / cancel / restore, and delete one appointment. Opened with ?id=<appointmentId>. */
export default function AppointmentDetails() {
  const timeOf = useTimeOf();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pets } = usePets();
  const { prefs } = usePrefs();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allowed, setAllowed] = useState(true);

  // Reload on focus so changes made in the edit screen show up when we come back.
  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      notificationsAllowed().then(setAllowed).catch(() => {});
      fetchAppointment(id)
        .then((a) => {
          setAppointment(a);
          setError(a ? "" : "This appointment no longer exists.");
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false));
    }, [id]),
  );

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  if (!appointment) {
    return (
      <View style={styles.screen}>
        <ErrorText>{error || "Appointment not found."}</ErrorText>
        <Button title="Close" onPress={() => router.back()} />
      </View>
    );
  }

  const pet = pets.find((p) => p.id === appointment.pet_id);
  const petName = pet?.name;
  const petLines = pet ? petDetailRows(pet, new Date(), prefs.weightUnit).map((r) => `${r.label}: ${r.value}`) : [];
  const start = new Date(appointment.start_time);
  const hasPlace = appointment.place_name !== null;

  const changeStatus = async (status: Appointment["status"]) => {
    setBusy(true);
    const err = await setAppointmentStatus(appointment.id, status);
    if (!err && status !== "scheduled") await cancelReminder(appointment.id).catch(() => {});
    // Restoring to "scheduled" reschedules the reminder when the calendar regains focus.
    if (err) setError(err);
    else setAppointment({ ...appointment, status });
    setBusy(false);
  };

  const open = (url: string) => Linking.openURL(url).catch(() => setError("Couldn’t open that link on this phone."));

  const confirmCancel = () =>
    Alert.alert("Cancel this appointment?", "It stays in your list as cancelled, and its reminder is removed.", [
      { text: "Keep", style: "cancel" },
      { text: "Cancel appointment", style: "destructive", onPress: () => changeStatus("cancelled") },
    ]);

  const confirmDelete = () =>
    Alert.alert("Delete this appointment?", "This permanently removes it. This can’t be undone.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          const err = await deleteAppointment(appointment.id);
          if (err) {
            setError(err);
            setBusy(false);
            return;
          }
          await cancelReminder(appointment.id).catch(() => {}); // the row is gone, so the calendar sync can't clear it
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.h1}>{appointment.title}</Text>
      <Text style={[styles.muted, { marginBottom: 8 }]}>{statusLabel(appointment.status)}</Text>
      <ErrorText>{error}</ErrorText>

      <View style={styles.card}>
        {petName ? <Row label="Pet" value={petName} /> : null}
        <Row label="Date" value={start.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} />
        <Row label="Time" value={`${timeOf(appointment.start_time)} – ${timeOf(appointment.end_time)}`} />
        <Row label="Length" value={duration(durationMinutes(appointment))} />
        <Row label="Reminder" value={reminderLabel(appointment.reminder_minutes)} />
        <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>{reminderStatus(appointment, allowed)}</Text>
      </View>

      {appointment.notes ? (
        <View style={styles.card}>
          <Text style={{ fontWeight: "600" }}>Notes</Text>
          <Text>{appointment.notes}</Text>
        </View>
      ) : null}

      {hasPlace ? (
        <View style={styles.card}>
          <Text style={{ fontWeight: "600" }}>📍 {appointment.place_name}</Text>
          {appointment.place_address ? <Text style={styles.muted}>{appointment.place_address}</Text> : null}
          {appointment.place_lat != null && appointment.place_lon != null ? (
            <Button
              title="Open in Maps"
              secondary
              onPress={() => openInMaps({ lat: appointment.place_lat!, lon: appointment.place_lon!, name: appointment.place_name ?? undefined, address: appointment.place_address ?? undefined })}
            />
          ) : null}
          {appointment.place_phone ? <Button title={`Call to book · ${appointment.place_phone}`} secondary onPress={() => open(telUrl(appointment.place_phone!))} /> : null}
          {appointment.place_website ? <Button title="Website" secondary onPress={() => open(appointment.place_website!)} /> : null}
          <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>
            miji can’t book with the clinic or store. Call them to confirm this time.
          </Text>
        </View>
      ) : null}

      <Button
        title="Share details"
        secondary
        onPress={() => shareAppointmentText(appointment, petName, petLines).catch(() => setError("Couldn’t open the share sheet."))}
      />
      <Button
        title="Add to Calendar"
        secondary
        onPress={async () => {
          if (!(await shareAsCalendarFile(appointment, petName, petLines))) setError("Couldn’t create the calendar file.");
        }}
      />
      <View style={{ height: 12 }} />
      <Button title="Edit" disabled={busy} onPress={() => router.push({ pathname: "/appointment", params: { id: appointment.id } })} />
      {appointment.status === "scheduled" ? (
        <>
          <Button title="Mark as completed" secondary disabled={busy} onPress={() => changeStatus("completed")} />
          <Button title="Cancel appointment" secondary disabled={busy} onPress={confirmCancel} />
        </>
      ) : (
        <Button title="Restore to scheduled" secondary disabled={busy} onPress={() => changeStatus("scheduled")} />
      )}
      <View style={{ height: 12 }} />
      <Button title="Delete appointment" secondary disabled={busy} onPress={confirmDelete} />
      <Button title="Close" secondary onPress={() => router.back()} />
    </ScrollView>
  );
}
