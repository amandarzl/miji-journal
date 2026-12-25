import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Linking, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { cancelAllReminders, ensureNotificationPermission, notificationsAllowed } from "@/src/features/calendar/reminders";
import { ROLE_OPTIONS, useProfile, type Role } from "@/src/features/profile/ProfileProvider";
import { REMINDER_OPTIONS, reminderKey, type TimeFormat, type WeightUnit } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { usePets } from "@/src/features/pets/PetProvider";
import { removeMomentFiles } from "@/src/features/moments/api";
import { removeAllMyPhotos } from "@/src/features/pets/photo";
import { clearLocalData } from "@/src/features/places/cache";
import { supabase } from "@/src/lib/supabase";
import { Button, ChoiceChips, ErrorText, Field, styles } from "@/src/ui";

const WEIGHT_OPTIONS: { key: WeightUnit; label: string }[] = [
  { key: "kg", label: "Kilograms (kg)" },
  { key: "lb", label: "Pounds (lb)" },
];
const TIME_OPTIONS: { key: TimeFormat; label: string }[] = [
  { key: "12h", label: "12-hour (3:30 PM)" },
  { key: "24h", label: "24-hour (15:30)" },
];

export default function Settings() {
  const { profile, updateProfile } = useProfile();
  const { prefs, setPrefs } = usePrefs();
  const { pet, pets } = usePets();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [role, setRole] = useState<Role>(profile?.role ?? "owner");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [notifOn, setNotifOn] = useState<boolean | null>(null);

  // Re-read when returning from the phone's Settings app.
  useFocusEffect(
    useCallback(() => {
      notificationsAllowed().then(setNotifOn);
    }, []),
  );

  const saveProfile = async () => {
    setError("");
    setSaved("");
    const err = await updateProfile({ full_name: name.trim() || null, role });
    if (err) setError(err);
    else setSaved("Saved.");
  };

  const signOut = async () => {
    await cancelAllReminders().catch(() => {});
    await clearLocalData();
    await supabase.auth.signOut();
  };

  const deleteAccount = () =>
    Alert.alert(
      "Delete your account?",
      "This permanently deletes your account and every pet you own, with all their entries, appointments and photos, for everyone they are shared with. Pets shared with you stay with their owners. It can’t be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () =>
            Alert.alert("Are you sure?", "Your account and your pets will be gone for good.", [
              { text: "Keep my account", style: "cancel" },
              {
                text: "Delete everything",
                style: "destructive",
                onPress: async () => {
                  setError("");
                  const userId = profile?.id;
                  if (userId) {
                    await removeMomentFiles(pets.filter((p) => p.owner_id === userId).map((p) => p.id));
                    await removeAllMyPhotos(userId);
                  }
                  const { error: failure } = await supabase.rpc("delete_my_account");
                  if (failure) return setError(failure.message);
                  await cancelAllReminders().catch(() => {});
                  await clearLocalData();
                  await supabase.auth.signOut({ scope: "local" });
                },
              },
            ]),
        },
      ],
    );

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h2}>Profile</Text>
      <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" maxLength={60} />
      <Text style={styles.label}>Role</Text>
      <ChoiceChips options={ROLE_OPTIONS} value={role} onChange={setRole} />
      {profile?.email ? <Text style={[styles.muted, { marginBottom: 8 }]}>Signed in as {profile.email}</Text> : null}
      <Button title="Save profile" onPress={saveProfile} />
      {saved ? <Text>{saved}</Text> : null}
      <ErrorText>{error}</ErrorText>

      <Text style={styles.h2}>Units</Text>
      <Text style={styles.label}>Weight</Text>
      <ChoiceChips options={WEIGHT_OPTIONS} value={prefs.weightUnit} onChange={(weightUnit) => setPrefs({ weightUnit })} />
      <Text style={styles.label}>Time</Text>
      <ChoiceChips options={TIME_OPTIONS} value={prefs.timeFormat} onChange={(timeFormat) => setPrefs({ timeFormat })} />
      <Text style={styles.muted}>The time picker follows your phone’s own 12/24-hour setting.</Text>

      <Text style={styles.h2}>Reminders</Text>
      <Text style={styles.label}>Default reminder for new appointments</Text>
      <ChoiceChips
        options={REMINDER_OPTIONS}
        value={reminderKey(prefs.reminderMinutes)}
        onChange={(k) => setPrefs({ reminderMinutes: REMINDER_OPTIONS.find((o) => o.key === k)?.minutes ?? null })}
      />
      <Text style={{ marginBottom: 4 }}>Notifications: {notifOn === null ? "…" : notifOn ? "allowed" : "not allowed"}</Text>
      {notifOn === false ? (
        <View style={{ alignItems: "flex-start" }}>
          <Button
            title="Allow notifications"
            secondary
            onPress={async () => {
              const ok = await ensureNotificationPermission();
              setNotifOn(ok);
              if (!ok) Linking.openSettings();
            }}
          />
        </View>
      ) : null}

      <Text style={styles.h2}>Pets & goals</Text>
      {/* Goals belong to a pet; without one that page is empty. */}
      {pet ? <Button title="Daily goals" secondary onPress={() => router.push("/goals")} /> : null}
      <Button title="Privacy policy" secondary onPress={() => router.push("/privacy")} />

      <Text style={styles.h2}>Setup</Text>

      <Text style={styles.h2}>Account</Text>
      <Button title="Sign out" secondary onPress={signOut} />
      <Button title="Delete my account" secondary onPress={deleteAccount} />
      <ErrorText>{error}</ErrorText>
    </ScrollView>
  );
}
