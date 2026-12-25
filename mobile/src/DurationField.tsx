// Two small boxes, Hours and Minutes, for lengths of time. The value is TOTAL MINUTES (null = still empty).
import { TextInput } from "react-native";

import { Text, View } from "@/components/Themed";
import { styles } from "@/src/ui";
import { C } from "@/src/theme";

const digits = (t: string): number => (t.replace(/\D/g, "") === "" ? 0 : Number(t.replace(/\D/g, "")));

/** Combine typed hours + minutes into total minutes, clamped to 0..maxMinutes (minutes box capped at 59). */
export function combineDuration(hoursText: string, minutesText: string, maxMinutes: number): number {
  const total = digits(hoursText) * 60 + Math.min(digits(minutesText), 59);
  return Math.min(total, maxMinutes);
}

type Props = {
  label: string;
  value: number | null;
  onChange: (minutes: number) => void;
  /** Largest allowed total, in minutes. Default 24 hours. */
  maxMinutes?: number;
};

export function DurationField({ label, value, onChange, maxMinutes = 1440 }: Props) {
  const h = value === null ? "" : String(Math.floor(value / 60));
  const m = value === null ? "" : String(value % 60);
  const box = [styles.input, styles.inputText, { width: 72, textAlign: "center" as const }];

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`${label}: hours`}
          style={box}
          value={h}
          placeholder="0"
          placeholderTextColor={C.placeholder}
          keyboardType="number-pad"
          maxLength={3}
          onChangeText={(t) => onChange(combineDuration(t, m, maxMinutes))}
        />
        <Text>hours</Text>
        <TextInput
          accessibilityLabel={`${label}: minutes`}
          style={box}
          value={m}
          placeholder="0"
          placeholderTextColor={C.placeholder}
          keyboardType="number-pad"
          maxLength={2}
          onChangeText={(t) => onChange(combineDuration(h, t, maxMinutes))}
        />
        <Text>min</Text>
      </View>
    </View>
  );
}
