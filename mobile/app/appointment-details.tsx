import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { deleteAppointment, fetchAppointment, setAppointmentStatus } from "@/src/features/calendar/api";
import { shareAppointmentText, shareAsCalendarFile } from "@/src/features/calendar/exportIcs";
import { petDetailRows } from "@/src/features/pets/logic";
import { durationMinutes, reminderLabel, reminderStatus, statusLabel, type Appointment } from "@/src/features/calendar/logic";
import { addToGoogleCalendar, CALENDAR_API } from "@/src/features/calendar/googleCalendar";
import { cancelReminder, notificationsAllowed } from "@/src/features/calendar/reminders";
import { duration } from "@/src/features/care/logic";
import { openInMaps } from "@/src/features/places/openInMaps";
import { telUrl } from "@/src/features/places/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { Icon, type IconName } from "@/src/Icon";
import { SavedToast, Toast } from "@/src/Toast";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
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
  useTheme();
  const timeOf = useTimeOf();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pets } = usePets();
  const { prefs } = usePrefs();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(""); // the notice after adding to Google
  const [allowed, setAllowed] = useState(true);
  const [menu, setMenu] = useState(false);
  const insets = useSafeAreaInsets();

  // Android's back button closes the menu first.
  useEffect(() => {
    if (!menu) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenu(false);
      return true;
    });
    return () => sub.remove();
  }, [menu]);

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

  const toGoogle = async () => {
    setSending(true);
    setError("");
    setSent("");
    const err = await addToGoogleCalendar(appointment.id);
    if (!err) {
      setSent(appointment.google_event_id ? "Google Calendar updated" : "Added to your Google Calendar");
      setAppointment({ ...appointment, google_event_id: appointment.id });
    } else if (err !== "closed") Alert.alert("Google Calendar", err);
    setSending(false);
  };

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

  const share = () =>
    Alert.alert("Share this appointment", undefined, [
      { text: "Details as a message", onPress: () => shareAppointmentText(appointment, petName, petLines).catch(() => setError("Couldn’t open the share sheet.")) },
      {
        text: "Calendar file",
        onPress: async () => {
          if (!(await shareAsCalendarFile(appointment, petName, petLines))) setError("Couldn’t create the calendar file.");
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);

  const scheduled = appointment.status === "scheduled";

  // One line of the ··· menu. The menu closes before the action runs.
  const item = (icon: IconName, label: string, onPress: () => void, color: string = C.ink, off?: boolean) => (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => {
        setMenu(false);
        onPress();
      }}
      style={[look.item, off && { opacity: 0.5 }]}>
      <Icon name={icon} size={20} color={color} />
      <Text style={{ flex: 1, fontWeight: "600", color }}>{label}</Text>
      <Icon name="next" size={16} color={C.muted} />
    </Pressable>
  );

  // An iPhone modal already sits below the status bar; Android's covers the whole screen.
  const top = Platform.OS === "ios" ? 12 : insets.top + 8;

  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <View style={[look.header, { paddingTop: top }]}>
        <Text style={look.heading}>Appointment details</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.push({ pathname: "/appointment", params: { id: appointment.id } })} style={look.edit}>
          <Text style={{ fontWeight: "600", color: C.greenText }}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 8, paddingBottom: insets.bottom + 110 }]}>
      <ErrorText>{error}</ErrorText>

      <View style={styles.card}>
        {petName ? <Row label="Pet" value={petName} /> : null}
        <Row label="Visit" value={appointment.title} />
        {scheduled ? null : <Row label="Status" value={statusLabel(appointment.status)} />}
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

      </ScrollView>

      {menu ? <Pressable accessibilityLabel="Close menu" onPress={() => setMenu(false)} style={look.shade} /> : null}
      <View style={[look.dock, { paddingBottom: insets.bottom + 12 }]}>
        {sending ? (
          <View style={look.sending}>
            <Text style={{ fontWeight: "600", color: C.greenText }}>Adding to Google Calendar…</Text>
          </View>
        ) : null}
        {menu ? (
          <View accessibilityRole="menu" style={look.menu}>
            <View style={look.grabber} />
            {item("send", "Share appointment", share)}
            {CALENDAR_API && scheduled ? item("calendar", appointment.google_event_id ? "Update Google Calendar" : "Add to Google Calendar", toGoogle, C.ink, sending || busy) : null}
            {scheduled ? item("eventOff", "Cancel visit", confirmCancel, C.ink, busy) : null}
            {item("trash", "Delete appointment", confirmDelete, C.danger, busy)}
          </View>
        ) : null}
        <View style={[styles.row, { gap: 10, marginTop: 10 }]}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => changeStatus(scheduled ? "completed" : "scheduled")} style={[look.main, busy && { opacity: 0.5 }]}>
            <Icon name="done" size={20} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{scheduled ? "Mark completed" : "Restore to scheduled"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={menu ? "Close menu" : "More"} accessibilityState={{ expanded: menu }} onPress={() => setMenu(!menu)} style={[look.more, menu && { backgroundColor: C.card }]}>
            <Icon name={menu ? "close" : "more"} size={22} color={C.greenText} />
          </Pressable>
        </View>
      </View>
      {/* Sits just above the bottom buttons. */}
      <Toast message={sent} onDone={() => setSent("")} bottom={insets.bottom + 76} />
      <SavedToast bottom={insets.bottom + 76} />
    </View>
  );
}

const look = themed(() => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  heading: { flex: 1, fontSize: 20, fontWeight: "600", letterSpacing: -0.4 },
  edit: { height: 36, paddingHorizontal: 16, borderRadius: 18, justifyContent: "center", backgroundColor: C.pill },
  shade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(36, 55, 47, 0.3)" },
  dock: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 4 },
  sending: { padding: 12, borderRadius: 12, backgroundColor: C.pill },
  menu: { marginTop: 10, borderRadius: 22, backgroundColor: C.card, paddingTop: 8, ...SHADOW.raised },
  grabber: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 2 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  main: { flex: 1, minHeight: 52, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: C.green, ...SHADOW.raised },
  more: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: C.pill },
}));
