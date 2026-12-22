// Deliberately plain building blocks for the feature phase. Restyle later in one place.
import { Pressable, StyleSheet, TextInput, type TextInputProps } from "react-native";

import { Text, View, useThemeColor } from "@/components/Themed";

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
      <Text style={[styles.buttonText, secondary && { color: "#2f6f55" }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  const color = useThemeColor({}, "text");
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#888"
        {...props}
        style={[styles.input, { color }, props.style]}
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
  textColor,
}: {
  options: { key: K; label: string }[];
  value: K | null;
  onChange: (key: K) => void;
  /** Fixed label colour, for use on a background that does not follow the light/dark theme. */
  textColor?: string;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o.key }}
          onPress={() => onChange(o.key)}
          style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, value === o.key && { borderColor: "#2f6f55", borderWidth: 2 }]}>
          <Text style={textColor ? { color: textColor } : undefined}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Shown instead of an empty state when loading failed, so a bad connection never looks like "you have no pets". */
export function LoadError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.h1}>Couldn’t load</Text>
      <Text style={[styles.muted, { marginBottom: 12 }]}>Check your connection and try again.{message ? ` (${message})` : ""}</Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string }) {
  return children ? (
    <Text accessibilityRole="alert" style={{ color: "#b3261e", marginBottom: 8 }}>
      {children}
    </Text>
  ) : null;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  // For ScrollView/SectionList contentContainerStyle: must NOT have flex:1, or the content is squeezed into one screen and cannot scroll.
  content: { padding: 16, paddingBottom: 48 },
  h1: { fontSize: 24, fontWeight: "700", marginBottom: 4 },
  h2: { fontSize: 18, fontWeight: "600", marginTop: 20, marginBottom: 8 },
  muted: { opacity: 0.65 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  card: { borderWidth: 1, borderColor: "#8884", borderRadius: 12, padding: 12, marginBottom: 8 },
  button: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: "#2f6f55",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginVertical: 4,
  },
  buttonSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#2f6f55" },
  buttonText: { color: "#fff", fontWeight: "600" },
  label: { fontWeight: "600", marginBottom: 4 },
  input: { minHeight: 44, borderWidth: 1, borderColor: "#8886", borderRadius: 10, paddingHorizontal: 12 },
});
