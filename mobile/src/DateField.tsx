// A real date / time picker. The value stays a "YYYY-MM-DD" or "HH:MM" string so the rest of the app is unchanged.
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Platform, Pressable } from "react-native";

import { Text, View } from "@/components/Themed";
import { Button, styles } from "@/src/ui";

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-03-12" -> local Date at midnight; null when blank or not a real day. */
export function parseDateValue(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
}

/** "10:30" -> today's Date at that time; null when blank or invalid. */
export function parseTimeValue(v: string): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  const d = new Date();
  d.setHours(+m[1], +m[2], 0, 0);
  return d;
}

export const formatDateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const formatTimeValue = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

type Props = {
  label: string;
  value: string;
  onChange: (next: string) => void;
  mode?: "date" | "time";
  /** Lets the user clear the value (shows a Clear button once something is chosen). */
  optional?: boolean;
  maximumDate?: Date;
  minimumDate?: Date;
};

export function DateField({ label, value, onChange, mode = "date", optional, maximumDate, minimumDate }: Props) {
  const parse = mode === "date" ? parseDateValue : parseTimeValue;
  const format = mode === "date" ? formatDateValue : formatTimeValue;
  const current = parse(value);
  const shown = current
    ? mode === "date"
      ? current.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
      : value.trim().padStart(5, "0")
    : null;

  const apply = (e: DateTimePickerEvent, picked?: Date) => {
    if (e.type === "set" && picked) onChange(format(picked));
  };

  // Empty optional field: pick today (or the latest allowed day) as the starting point.
  const startDate = () => {
    const now = new Date();
    return maximumDate && now > maximumDate ? maximumDate : now;
  };

  const openAndroid = () =>
    DateTimePickerAndroid.open({
      value: current ?? startDate(),
      mode,
      is24Hour: true,
      maximumDate,
      minimumDate,
      onChange: apply,
    });

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.row, { flexWrap: "wrap" }]}>
        {Platform.OS === "ios" && current ? (
          <DateTimePicker
            accessibilityLabel={label}
            value={current}
            mode={mode}
            display="compact"
            maximumDate={maximumDate}
            minimumDate={minimumDate}
            onChange={apply}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => (Platform.OS === "ios" ? onChange(format(startDate())) : openAndroid())}
            style={[styles.input, { justifyContent: "center", minWidth: 180 }]}>
            <Text style={shown ? undefined : styles.muted}>{shown ?? (mode === "date" ? "Choose a date" : "Choose a time")}</Text>
          </Pressable>
        )}
        {optional && current ? <Button title="Clear" secondary onPress={() => onChange("")} /> : null}
      </View>
    </View>
  );
}
