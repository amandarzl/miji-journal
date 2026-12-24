import * as Location from "expo-location";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { ensureNotificationPermission, notificationsAllowed } from "@/src/features/calendar/reminders";
import { usePets } from "@/src/features/pets/PetProvider";
import { ROLE_OPTIONS, useProfile, type Role } from "@/src/features/profile/ProfileProvider";
import { lookFields, lookOf, type Look } from "@/src/features/room/look";
import { LookPicker } from "@/src/features/room/LookPicker";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { REMINDER_OPTIONS, reminderKey } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { Button, ChoiceChips, ErrorText, Field, styles } from "@/src/ui";

const STEPS = ["Welcome", "About you", "Your first pet", "Your virtual pet", "Daily goals", "Reminders & location"] as const;
const LOOK_STEP = 3;
type PermissionState = "unknown" | "granted" | "blocked" | "not-asked";

/** First-run setup. Every step can be skipped; Finish marks setup done (profiles.onboarded_at). */
export default function Onboarding() {
  const { profile, updateProfile, completeOnboarding } = useProfile();
  const { pet, updatePet } = usePets();
  const { session } = useAuth();
  const mine = pet !== null && pet.owner_id === session?.user.id; // only the owner can change a pet's look
  const [draft, setDraft] = useState<{ petId: string; look: Look } | null>(null);
  const petLook = pet ? (draft?.petId === pet.id ? draft.look : lookOf(pet)) : null;
  const { prefs, setPrefs } = usePrefs();
  const [step, setStepState] = useState(0);
  const stepKey = `onboarding:step:${profile?.id ?? ""}`;
  // Remember the step, so a reload in the middle of setup continues from the same page.
  const setStep = (n: number) => {
    setStepState(n);
    AsyncStorage.setItem(stepKey, String(n)).catch(() => {});
  };
  const [name, setName] = useState(profile?.full_name ?? "");
  const [role, setRole] = useState<Role>(profile?.role ?? "owner");
  const [notif, setNotif] = useState<PermissionState>("unknown");
  const [loc, setLoc] = useState<PermissionState>("unknown");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const readPermissions = useCallback(async () => {
    setNotif((await notificationsAllowed()) ? "granted" : "not-asked");
    try {
      const p = await Location.getForegroundPermissionsAsync();
      setLoc(p.granted ? "granted" : p.canAskAgain ? "not-asked" : "blocked");
    } catch {
      setLoc("unknown");
    }
  }, []);

  const askNotifications = async () => {
    const ok = await ensureNotificationPermission();
    setNotif(ok ? "granted" : "blocked");
  };
  const askLocation = async () => {
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      setLoc(p.granted ? "granted" : "blocked");
    } catch {
      setLoc("blocked");
    }
  };

  const last = step === STEPS.length - 1;

  useEffect(() => {
    AsyncStorage.getItem(stepKey)
      .then((v) => {
        const n = Number(v);
        if (Number.isInteger(n) && n > 0 && n < STEPS.length) {
          setStepState(n);
          if (n === STEPS.length - 1) readPermissions();
        }
      })
      .catch(() => {});
  }, [stepKey, readPermissions]);

  const next = async () => {
    setError("");
    if (step === 1) {
      const trimmed = name.trim();
      setBusy(true);
      const err = await updateProfile({ full_name: trimmed || profile?.full_name || null, role });
      setBusy(false);
      if (err) return setError(err);
    }
    if (step === LOOK_STEP && pet && petLook && mine) {
      setBusy(true);
      const err = await updatePet(pet.id, { name: pet.name, species: pet.species, ...lookFields(petLook) });
      setBusy(false);
      if (err) return setError(err);
    }
    if (last) {
      setBusy(true);
      const err = await completeOnboarding();
      setBusy(false);
      if (err) setError(err);
      else AsyncStorage.removeItem(stepKey).catch(() => {});
      // On success the app swaps to the Home tabs by itself.
      return;
    }
    if (step + 1 === STEPS.length - 1) readPermissions();
    setStep(step + 1);
  };

  const stateText = (s: PermissionState) =>
    s === "granted" ? "✓ Allowed" : s === "blocked" ? "Blocked — turn it on in your phone settings" : s === "not-asked" ? "Not allowed yet" : "";

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.muted}>
        Step {step + 1} of {STEPS.length}
      </Text>
      <Text style={styles.h1}>{STEPS[step]}</Text>

      {step === 0 ? (
        <View>
          <Text style={{ marginBottom: 8 }}>miji helps you look after your pet:</Text>
          <Text>• Log walks, meals, sleep and health, and keep a daily streak.</Text>
          <Text>• Keep vet and grooming appointments with phone reminders.</Text>
          <Text>• Find pet stores, vets and groomers near you.</Text>
          <Text style={[styles.muted, { marginTop: 12 }]}>Setup takes about a minute. You can skip any step and change everything later in Settings.</Text>
        </View>
      ) : null}

      {step === 1 ? (
        <View>
          <Field label="What should miji call you?" value={name} onChangeText={setName} autoCapitalize="words" maxLength={60} />
          <Text style={styles.label}>You are a…</Text>
          <ChoiceChips options={ROLE_OPTIONS} value={role} onChange={setRole} />
        </View>
      ) : null}

      {step === 2 ? (
        <View>
          <Text style={{ marginBottom: 8 }}>Add the pet you look after. You can add more pets later.</Text>
          {pet ? <Text style={{ fontWeight: "600", marginBottom: 8 }}>✓ {pet.name} is added.</Text> : null}
          <Button title={pet ? "Add another pet" : "Add your pet"} secondary={Boolean(pet)} onPress={() => router.push("/pet-form")} />
        </View>
      ) : null}

      {step === LOOK_STEP ? (
        pet && petLook && mine ? (
          <View>
            <Text style={{ marginBottom: 12 }}>Make a virtual {pet.name} to live in the Room tab. Pick what looks closest; you can change it any time.</Text>
            <LookPicker species={pet.species} value={petLook} onChange={(l) => setDraft({ petId: pet.id, look: l })} />
          </View>
        ) : (
          <Text style={styles.muted}>{pet ? `${pet.name}’s owner chooses how ${pet.name} looks.` : "Add a pet first (previous step) to create your virtual pet."}</Text>
        )
      ) : null}

      {step === 4 ? (
        <View>
          <Text style={{ marginBottom: 8 }}>Set daily targets for activity, meals and sleep. Defaults are fine if you are not sure.</Text>
          {pet ? (
            <Button title={`Set ${pet.name}’s goals`} secondary onPress={() => router.push("/goals")} />
          ) : (
            <Text style={styles.muted}>Add a pet first to set goals.</Text>
          )}
        </View>
      ) : null}

      {step === 5 ? (
        <View>
          <Text style={styles.label}>Default appointment reminder</Text>
          <ChoiceChips
            options={REMINDER_OPTIONS}
            value={reminderKey(prefs.reminderMinutes)}
            onChange={(k) => setPrefs({ reminderMinutes: REMINDER_OPTIONS.find((o) => o.key === k)?.minutes ?? null })}
          />
          <View style={styles.card}>
            <Text style={{ fontWeight: "600" }}>Notifications</Text>
            <Text style={styles.muted}>So miji can remind you before an appointment. {stateText(notif)}</Text>
            {notif === "blocked" ? (
              <Button title="Open phone settings" secondary onPress={() => Linking.openSettings()} />
            ) : notif !== "granted" ? (
              <Button title="Allow notifications" secondary onPress={askNotifications} />
            ) : null}
          </View>
          <View style={styles.card}>
            <Text style={{ fontWeight: "600" }}>Location</Text>
            <Text style={styles.muted}>Only used to find pet stores near you. {stateText(loc)}</Text>
            {loc === "blocked" ? (
              <Button title="Open phone settings" secondary onPress={() => Linking.openSettings()} />
            ) : loc !== "granted" ? (
              <Button title="Allow location" secondary onPress={askLocation} />
            ) : null}
          </View>
        </View>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <View style={{ height: 8 }} />
      <Button
        title={busy ? "Please wait…" : last ? "Finish" : step === 0 ? "Get started" : step === 2 && !pet ? "Skip" : "Next"}
        disabled={busy}
        onPress={next}
      />
      {/* A failed save (for example offline) must not trap anyone in setup. */}
      {step === LOOK_STEP && error ? (
        <Button
          title="Skip for now"
          secondary
          disabled={busy}
          onPress={() => {
            setError("");
            setStep(step + 1);
          }}
        />
      ) : null}
      {step > 0 ? <Button title="Back" secondary disabled={busy} onPress={() => {
            setError("");
            setStep(step - 1);
          }} /> : null}
    </ScrollView>
  );
}
