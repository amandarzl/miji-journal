import { Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { C, SHEET } from "@/src/theme";
import { styles } from "@/src/ui";

import { COLORS, NO_MARKINGS, kindOf, shapesFor, type Look } from "./look";
import { P } from "./palette";
import { PetFigure } from "./PetFigure";

/** Choose how the virtual pet looks. Used in first-run setup and in the Customize sheet; saving is up to the screen.
 *  `compact` leaves out the big picture, for the sheet, where the pet in the room above it is the preview. */
export function LookPicker({ species, value, onChange, compact = false }: { species: string; value: Look; onChange: (look: Look) => void; compact?: boolean }) {
  return (
    <View>
      {compact ? null : (
        <View style={look.preview}>
          <PetFigure look={value} size={200} />
        </View>
      )}

      <Text style={styles.label}>Shape</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ marginBottom: 12 }}>
        {shapesFor(kindOf(species)).map((s) => {
          const selected = s.key === value.shape;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={s.label}
              onPress={() => onChange({ ...value, shape: s.key })}
              style={[look.shape, compact && look.sheetShape, selected && (compact ? { borderColor: SHEET.accent } : look.selected)]}>
              <PetFigure look={{ ...value, shape: s.key }} size={72} />
              <Text style={{ marginTop: 4, fontSize: 13, fontWeight: "600" }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Fur color</Text>
      <Swatches value={value.color} onChange={(color) => onChange({ ...value, color })} />
      <Text style={styles.label}>Markings</Text>
      <Swatches none value={value.markings} onChange={(markings) => onChange({ ...value, markings })} />
    </View>
  );
}

function Swatches({ value, onChange, none }: { value: string; onChange: (key: string) => void; none?: boolean }) {
  const options = none ? [{ key: NO_MARKINGS, label: "No markings", hex: C.card }, ...COLORS] : COLORS;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
      {options.map((c) => {
        const selected = c.key === value;
        return (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={c.label}
            onPress={() => onChange(c.key)}
            style={[look.swatch, selected && { borderColor: C.green }]}>
            <View style={[look.dot, { backgroundColor: c.hex }]}>{c.key === NO_MARKINGS ? <Icon name="close" size={18} color={C.muted} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

const look = StyleSheet.create({
  preview: { alignItems: "center", paddingVertical: 12, marginBottom: 14, borderRadius: 24, backgroundColor: P.wall },
  shape: { width: 104, alignItems: "center", paddingVertical: 8, borderRadius: 18, borderWidth: 2, borderColor: C.line, backgroundColor: C.card },
  sheetShape: { borderRadius: 20, borderWidth: 2.5, borderColor: "transparent", backgroundColor: SHEET.card },
  selected: { borderColor: C.green, backgroundColor: C.selected },
  swatch: { width: 46, height: 46, borderRadius: 23, borderWidth: 3, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.inputLine, alignItems: "center", justifyContent: "center" },
});
