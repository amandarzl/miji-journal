import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
import { Toast } from "@/src/Toast";
import { Icon, type IconName } from "@/src/Icon";
import { C, SHADOW, setThemeMode, themeMode, type ThemeMode, themed, useTheme } from "@/src/theme";
import { Button, ErrorText, Field, IconButton, styles } from "@/src/ui";

const WEIGHT_OPTIONS: { key: WeightUnit; label: string }[] = [
  { key: "kg", label: "Kilograms (kg)" },
  { key: "lb", label: "Pounds (lb)" },
];
const TIME_OPTIONS: { key: TimeFormat; label: string }[] = [
  { key: "12h", label: "12-hour (3:30 PM)" },
  { key: "24h", label: "24-hour (15:30)" },
];

/** Single-choice pills. `wide` shares the row equally between them. */
function Pills<K extends string>({ options, value, onChange, wide }: { options: { key: K; label: string; icon?: IconName }[]; value: K; onChange: (key: K) => void; wide?: boolean }) {
  return (
    <View style={[ui.plain, { flexDirection: "row", flexWrap: "wrap", gap: 8 }]}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o.key }}
          onPress={() => onChange(o.key)}
          style={[ui.pill, wide && { flex: 1 }, value === o.key && ui.pillOn]}>
          {o.icon ? <Icon name={o.icon} size={17} color={C.greenText} /> : null}
          <Text style={{ fontSize: 13, fontWeight: value === o.key ? "700" : "500" }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** One line of a list card: icon, name, and an arrow when it opens a page. */
function Row({ icon, label, onPress, opens, danger, divider }: { icon: IconName; label: string; onPress: () => void; opens?: boolean; danger?: boolean; divider?: boolean }) {
  const color = danger ? C.danger : C.ink;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [ui.item, divider && ui.divider, pressed && { backgroundColor: C.selected }]}>
      <Icon name={icon} size={20} color={danger ? C.danger : C.greenText} />
      <Text style={{ flex: 1, fontWeight: "600", color }}>{label}</Text>
      {opens ? <Icon name="next" size={18} color={C.muted} /> : null}
    </Pressable>
  );
}

const THEME_OPTIONS: { key: ThemeMode; label: string; icon: IconName }[] = [
  { key: "light", label: "Light", icon: "sun" },
  { key: "dark", label: "Dark", icon: "moon" },
  { key: "system", label: "Phone", icon: "phone" }, // follows the phone's own setting
];

export default function Settings() {
  useTheme();
  const insets = useSafeAreaInsets();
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
    else setSaved("Profile saved");
  };

  const askNotifications = async () => {
    const ok = await ensureNotificationPermission();
    setNotifOn(ok);
    if (!ok) Linking.openSettings();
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
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <View style={[styles.row, { paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 4, backgroundColor: "transparent" }]}>
        {/* There may be nothing to go back to, for example after the app reloads on this page. */}
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} bg={C.card} />
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: "center", fontSize: 19, fontWeight: "600", marginRight: 44 }}>
          Settings
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <Text style={ui.heading}>Profile</Text>
        <View style={ui.card}>
          <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" maxLength={60} />
          <Text style={ui.label}>Role</Text>
          <Pills options={ROLE_OPTIONS} value={role} onChange={setRole} />
          {profile?.email ? <Text style={[styles.muted, { fontSize: 13, marginTop: 12 }]}>Signed in as {profile.email}</Text> : null}
          <View style={[ui.plain, { marginTop: 8 }]}>
            <Button title="Save profile" onPress={saveProfile} />
          </View>
        </View>

        {/* Goals belong to a pet; without one that page is empty. */}
        {pet ? (
          <>
            <Text style={ui.heading}>Pets & setup</Text>
            <View style={ui.list}>
              <Row icon="flag" label="Daily goals" opens onPress={() => router.push("/goals")} />
            </View>
          </>
        ) : null}

        <Text style={ui.heading}>Preferences</Text>
        <View style={ui.card}>
          <Text style={ui.label}>Appearance</Text>
          <Pills wide options={THEME_OPTIONS} value={themeMode} onChange={(mode) => (mode === themeMode ? null : setThemeMode(mode).catch(() => setError("Couldn’t change the appearance.")))} />
          <View style={ui.rule} />
          <Text style={ui.label}>Time format</Text>
          <Pills wide options={TIME_OPTIONS} value={prefs.timeFormat} onChange={(timeFormat) => setPrefs({ timeFormat })} />
          <View style={ui.rule} />
          <Text style={ui.label}>Weight</Text>
          <Pills wide options={WEIGHT_OPTIONS} value={prefs.weightUnit} onChange={(weightUnit) => setPrefs({ weightUnit })} />
          <View style={ui.rule} />
          <View style={[styles.row, ui.plain, { justifyContent: "space-between", marginBottom: 8 }]}>
            <Text style={[ui.label, { flex: 1, marginBottom: 0 }]}>Default appointment reminder</Text>
            {notifOn === null ? null : (
              // Tapping only does something while notifications are off.
              <Pressable accessibilityRole={notifOn ? "text" : "button"} disabled={notifOn} onPress={askNotifications} hitSlop={8} style={[ui.badge, !notifOn && { backgroundColor: C.sand }]}>
                <Icon name="bell" size={13} color={notifOn ? C.greenText : C.sandInk} />
                <Text style={{ fontSize: 12, fontWeight: "600", color: notifOn ? C.greenText : C.sandInk }}>{notifOn ? "Allowed" : "Turn on"}</Text>
              </Pressable>
            )}
          </View>
          <Pills
            options={REMINDER_OPTIONS}
            value={reminderKey(prefs.reminderMinutes)}
            onChange={(k) => setPrefs({ reminderMinutes: REMINDER_OPTIONS.find((o) => o.key === k)?.minutes ?? null })}
          />
        </View>

        <Text style={ui.heading}>Legal</Text>
        <View style={ui.list}>
          <Row icon="shield" label="Privacy policy" opens onPress={() => router.push("/privacy")} />
          <Row icon="document" label="Terms of use" opens divider onPress={() => router.push("/terms")} />
        </View>

        <Text style={ui.heading}>Account</Text>
        <View style={ui.list}>
          <Row icon="signOut" label="Sign out" onPress={signOut} />
          <Row icon="trash" label="Delete my account" danger divider onPress={deleteAccount} />
        </View>
        <ErrorText>{error}</ErrorText>
        <Text style={[styles.muted, { fontSize: 12, textAlign: "center", marginTop: 20 }]}>Flame animation: Noto Emoji by Google, CC BY 4.0</Text>
      </ScrollView>
      <Toast message={saved} onDone={() => setSaved("")} bottom={insets.bottom + 16} />
    </View>
  );
}

const ui = themed(() => StyleSheet.create({
  plain: { backgroundColor: "transparent" },
  heading: { fontSize: 16, fontWeight: "600", marginTop: 18, marginBottom: 8 },
  card: { padding: 16, borderRadius: 20, backgroundColor: C.card, ...SHADOW.soft },
  list: { borderRadius: 20, backgroundColor: C.card, overflow: "hidden", ...SHADOW.soft },
  item: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 54 },
  divider: { borderTopWidth: 1, borderTopColor: C.line },
  rule: { height: 1, backgroundColor: C.line, marginVertical: 14 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 8 },
  pill: { minHeight: 40, flexDirection: "row", gap: 6, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: C.selected, borderColor: C.green },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: C.pill },
}));
