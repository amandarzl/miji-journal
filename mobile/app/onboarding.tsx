import * as Location from "expo-location";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { ensureNotificationPermission, notificationsAllowed } from "@/src/features/calendar/reminders";
import { usePets } from "@/src/features/pets/PetProvider";
import { ROLE_OPTIONS, useProfile, type Role } from "@/src/features/profile/ProfileProvider";
import { REMINDER_OPTIONS, reminderKey } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { C, themed, useTheme } from "@/src/theme";
import { Button, ChoiceChips, ErrorText, Field, IconTile, styles } from "@/src/ui";

const STEPS = ["Welcome", "About you", "Your first pet", "Daily goals", "Reminders & location"] as const;
type PermissionState = "unknown" | "granted" | "blocked" | "not-asked";

const FEATURES: { icon: IconName; text: string }[] = [
  { icon: "walk", text: "Log walks, meals, sleep and health, and keep a daily streak." },
  { icon: "calendar", text: "Keep vet and grooming appointments with phone reminders." },
  { icon: "store", text: "Find pet stores, vets and groomers near you." },
];

/** A card with one thing to do, in the middle. */
function Ask({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: React.ReactNode }) {
  return (
    <View style={[styles.card, page.ask]}>
      <IconTile icon={icon} bg={C.pill} ink={C.greenText} size={52} />
      <Text style={{ fontSize: 17, fontWeight: "600", textAlign: "center" }}>{title}</Text>
      <Text style={[styles.muted, { textAlign: "center", fontSize: 13 }]}>{text}</Text>
      {children ? <View style={{ alignSelf: "stretch", backgroundColor: "transparent" }}>{children}</View> : null}
    </View>
  );
}

/** First-run setup. Every step can be skipped; Finish marks setup done (profiles.onboarded_at). */
export default function Onboarding() {
  useTheme();
  const { profile, updateProfile, completeOnboarding } = useProfile();
  const { pet } = usePets();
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
  const insets = useSafeAreaInsets();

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
        if (Number.isInteger(n) && n > 0) {
          const saved = Math.min(n, STEPS.length - 1); // setup once had one more step
          setStepState(saved);
          if (saved === STEPS.length - 1) readPermissions();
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

  /** A permission: a tick once allowed, otherwise the button that asks for it. */
  const permission = (title: string, why: string, state: PermissionState, ask: () => void) => (
    <View style={styles.card}>
      <View style={[styles.row, { justifyContent: "space-between", backgroundColor: "transparent" }]}>
        <Text style={{ fontWeight: "600" }}>{title}</Text>
        {state === "granted" ? (
          <View style={page.allowed}>
            <Icon name="check" size={13} color={C.greenText} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: C.greenText }}>Allowed</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.muted, { fontSize: 13, marginTop: 4 }]}>
        {why}
        {state === "blocked" ? " Blocked — turn it on in your phone settings." : ""}
      </Text>
      {state === "blocked" ? (
        <Button title="Open phone settings" secondary onPress={() => Linking.openSettings()} />
      ) : state !== "granted" ? (
        <Button title={`Allow ${title.toLowerCase()}`} secondary onPress={ask} />
      ) : null}
    </View>
  );

  const skip = step === 2 && !pet;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: C.screen }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, backgroundColor: "transparent" }}>
        <Text style={{ textAlign: "center", fontWeight: "600", marginBottom: 14 }}>Welcome to miji</Text>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.row, { gap: 6, backgroundColor: "transparent" }]}>
          {STEPS.map((name, i) => (
            <View key={name} style={[page.segment, i <= step && { backgroundColor: C.green }]} />
          ))}
        </View>
        <Text style={[styles.muted, { fontSize: 12, marginTop: 6 }]}>
          Step {step + 1} of {STEPS.length}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={[styles.h1, { marginBottom: 10 }]}>
          {STEPS[step]}
        </Text>

        {step === 0 ? (
          <>
            <Text style={{ marginBottom: 12 }}>miji helps you look after your pet:</Text>
            <View style={[styles.card, { gap: 14 }]}>
              {FEATURES.map((f) => (
                <View key={f.icon} style={[styles.row, { gap: 12, backgroundColor: "transparent" }]}>
                  <IconTile icon={f.icon} bg={C.pill} ink={C.greenText} size={40} />
                  <Text style={{ flex: 1, lineHeight: 20 }}>{f.text}</Text>
                </View>
              ))}
            </View>
            <Text style={[styles.muted, { fontSize: 13 }]}>Setup takes about a minute. You can skip any step and change everything later in Settings.</Text>
          </>
        ) : null}

        {step === 1 ? (
          <View style={styles.card}>
            <Field label="What should miji call you?" value={name} onChangeText={setName} autoCapitalize="words" maxLength={60} />
            <Text style={styles.label}>You are a…</Text>
            <ChoiceChips options={ROLE_OPTIONS} value={role} onChange={setRole} />
          </View>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={{ marginBottom: 12 }}>Add the pet you look after. You can add more pets later.</Text>
            <Ask icon="pets" title={pet ? `✓ ${pet.name} is added` : "Create a pet profile"} text="Track walks, meals, vet visits and daily reminders for your companion.">
              <Button title={pet ? "Add another pet" : "+ Add your pet"} secondary={Boolean(pet)} onPress={() => router.push("/pet-form")} />
            </Ask>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={{ marginBottom: 12 }}>Set daily targets for activity, meals and sleep. Defaults are fine if you are not sure.</Text>
            <Ask icon="flag" title={pet ? `${pet.name}’s daily goals` : "Add a pet first to set goals"} text="Once you add a pet, you can change walk minutes, meals and sleep targets here or in Settings.">
              {pet ? <Button title={`Set ${pet.name}’s goals`} secondary onPress={() => router.push("/goals")} /> : null}
            </Ask>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <Text style={styles.label}>Default appointment reminder</Text>
            <ChoiceChips
              options={REMINDER_OPTIONS}
              value={reminderKey(prefs.reminderMinutes)}
              onChange={(k) => setPrefs({ reminderMinutes: REMINDER_OPTIONS.find((o) => o.key === k)?.minutes ?? null })}
            />
            {permission("Notifications", "So miji can remind you before an appointment.", notif, askNotifications)}
            {permission("Location", "Only used to find pet stores near you.", loc, askLocation)}
          </>
        ) : null}

        <ErrorText>{error}</ErrorText>
      </ScrollView>

      <View style={[page.actions, { paddingBottom: insets.bottom + 12 }]}>
        {step > 0 ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              setError("");
              setStep(step - 1);
            }}
            style={[page.action, { backgroundColor: C.pill }]}>
            <Text style={{ fontWeight: "700", color: C.greenText }}>Back</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={next} style={[page.action, { backgroundColor: skip ? C.card : C.green }, busy && { opacity: 0.5 }]}>
          <Text style={{ fontWeight: "700", color: skip ? C.greenText : "#ffffff" }}>{busy ? "Please wait…" : last ? "Finish" : step === 0 ? "Get started" : skip ? "Skip" : "Next"}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const page = themed(() => StyleSheet.create({
  segment: { flex: 1, height: 5, borderRadius: 3, backgroundColor: C.line },
  ask: { alignItems: "center", gap: 10, paddingVertical: 22 },
  allowed: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: C.pill },
  actions: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 8, backgroundColor: "transparent" },
  action: { flex: 1, minHeight: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
}));
