// Shared building blocks. Colours and fonts come from src/theme.ts.
import type { ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { C, SHADOW, fontFor } from "@/src/theme";

/** Small label + big title at the top of a tab, which has no navigator header. Includes the space for the status bar. */
export function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.row, { justifyContent: "space-between", paddingTop: insets.top, marginBottom: 16 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={[styles.h1, { marginTop: 2, marginBottom: 0 }]}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

/** A tab with nothing to show yet because there is no pet. */
export function NoPet({ title, message, onAdd, onSettings }: { title: string; message: string; onAdd: () => void; onSettings?: () => void }) {
  return (
    <View style={styles.screen}>
      <PageHeader eyebrow="miji" title={title} />
      <Text style={[styles.muted, { marginBottom: 12 }]}>{message}</Text>
      <Button title="Add a pet" onPress={onAdd} />
      {onSettings ? <Button title="Settings" secondary onPress={onSettings} /> : null}
    </View>
  );
}

/** An icon on a soft coloured square. */
export function IconTile({ icon, bg, ink, size = 44 }: { icon: IconName; bg: string; ink: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: bg }}>
      <Icon name={icon} size={21} color={ink} />
    </View>
  );
}

/** A round button that only shows an icon, so it always needs a label for screen readers. */
export function IconButton({ icon, label, onPress, bg = "transparent", ink = C.greenText }: { icon: IconName; label: string; onPress: () => void; bg?: string; ink?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: bg }}>
      <Icon name={icon} size={22} color={ink} />
    </Pressable>
  );
}

export function CoinBadge({ coins }: { coins: number }) {
  return (
    <View accessibilityLabel={`${coins} coins`} style={styles.coins}>
      <Icon name="coin" size={18} color={C.coinInk} />
      <Text style={{ color: C.coinInk, fontWeight: "700" }}>{coins}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  secondary,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, secondary && styles.buttonSecondary, disabled && { opacity: 0.5 }]}>
      <Text style={[styles.buttonText, secondary && { color: C.greenText }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#6b7a72"
        {...props}
        style={[styles.input, styles.inputText, props.style]}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** A row of single-choice chips. */
export function ChoiceChips<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K | null;
  onChange: (key: K) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o.key }}
          onPress={() => onChange(o.key)}
          style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, value === o.key && styles.cardSelected]}>
          <Text>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Shown instead of an empty state when loading failed, so a bad connection never looks like "you have no pets". */
export function LoadError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
      <Text style={styles.h1}>Couldn’t load</Text>
      <Text style={[styles.muted, { marginBottom: 12 }]}>Check your connection and try again.{message ? ` (${message})` : ""}</Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string }) {
  return children ? (
    <Text accessibilityRole="alert" style={{ color: C.danger, marginBottom: 8 }}>
      {children}
    </Text>
  ) : null;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20 },
  // For ScrollView/SectionList contentContainerStyle: must NOT have flex:1, or the content is squeezed into one screen and cannot scroll.
  content: { padding: 20, paddingBottom: 48 },
  h1: { fontSize: 27, fontWeight: "600", letterSpacing: -0.8, marginBottom: 4 },
  h2: { fontSize: 20, fontWeight: "600", letterSpacing: -0.4, marginTop: 20, marginBottom: 8 },
  eyebrow: { fontSize: 12, fontWeight: "600", letterSpacing: 1.6, textTransform: "uppercase", color: C.muted },
  coins: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 22, backgroundColor: C.coin },
  muted: { color: C.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 14, marginBottom: 10, ...SHADOW.soft },
  cardSelected: { backgroundColor: C.selected, borderColor: C.green, borderWidth: 2 },
  button: {
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: C.green,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginVertical: 4,
  },
  buttonSecondary: { backgroundColor: C.pill },
  buttonText: { color: "#fff", fontWeight: "700" },
  label: { fontWeight: "600", color: C.greenText, marginBottom: 4 },
  input: { minHeight: 44, backgroundColor: C.card, borderWidth: 1, borderColor: C.inputLine, borderRadius: 12, paddingHorizontal: 12 },
  inputText: { color: C.ink, fontFamily: fontFor("400"), fontSize: 16 },
});
