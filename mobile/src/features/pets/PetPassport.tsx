// The "Pet passport" card from the Figma design: who the pet is, a three-dot menu, and three tabs that choose what is shown below it.
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { PetAvatar } from "@/src/PetAvatar";
import { C, isDark, themed } from "@/src/theme";

import type { Pet } from "./PetProvider";

export const PASSPORT_TABS = ["About", "Details", "Traits"] as const;
export type PassportTab = (typeof PASSPORT_TABS)[number];
export type PassportAction = { label: string; icon: IconName; onPress: () => void; danger?: boolean };

export const PAPER = themed(() => isDark
  ? { page: "#221f19", cover: "#3a3222", coverLine: "#4a402c", line: "#3a342a", tabs: C.journal, tab: "#4f4328", chip: "#352e22", stamp: "#2d281e", clip: "#a87350", ink: "#f0e8da", soft: "#cbbda3", label: "#c9b391", tabText: "#bfae8c", icon: "#e6d5b8", pressed: "#3a3326", menuLine: "#4a402c" }
  : { page: "#fffdf7", cover: "#eddfb8", coverLine: "#e2d1a6", line: "#eee4cf", tabs: C.journal, tab: "#f0dfab", chip: "#f5ead0", stamp: "#f5ecd7", clip: "#a87350", ink: "#302b23", soft: "#665841", label: "#6e5836", tabText: "#645539", icon: "#4e3d29", pressed: "#f1e7d3", menuLine: "#e6dac2" },
);

/** The pet's photo, or the same first-letter placeholder as on Home. The owner can tap the placeholder to add a photo. */
function Photo({ pet, onAdd, busy }: { pet: Pet; onAdd?: () => void; busy: boolean }) {
  const avatar = <PetAvatar url={pet.avatar_url} name={pet.name} size={92} radius={26} />;
  if (pet.avatar_url || !onAdd) return avatar;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add a photo of ${pet.name}`}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onAdd}
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <View style={busy && { opacity: 0.35 }}>{avatar}</View>
      {busy ? <ActivityIndicator color={PAPER.label} style={StyleSheet.absoluteFill} /> : null}
      <View style={look.camera}>
        <Icon name="camera" size={15} color="#fff" />
      </View>
    </Pressable>
  );
}

type Props = {
  pet: Pet;
  subtitle: string;
  /** Leave out when this person may not change the photo. */
  onAddPhoto?: () => void;
  photoBusy: boolean;
  rows: { label: string; value: string }[];
  actions: PassportAction[];
  tab: PassportTab;
  onTab: (tab: PassportTab) => void;
  /** Owned by the screen, so a tap anywhere outside the menu can close it. */
  menu: boolean;
  onMenu: (open: boolean) => void;
};

export function PetPassport({ pet, subtitle, onAddPhoto, photoBusy, rows, actions, tab, onTab, menu, onMenu }: Props) {
  return (
    <View style={look.cover}>
      <View style={look.page}>
        <View style={look.top}>
          <View style={look.stamp} pointerEvents="none">
            <Svg width={112} height={112} viewBox="0 0 112 100" fill="none" stroke={PAPER.stamp} strokeWidth={3}>
              <Circle cx={56} cy={50} r={41} />
              <Circle cx={56} cy={50} r={34} />
              <Path d="M21 43q18-15 35 0t35 0M21 53q18-15 35 0t35 0M25 64q16-13 31 0t31 0" />
            </Svg>
          </View>
          <View style={look.who}>
            <Photo pet={pet} onAdd={onAddPhoto} busy={photoBusy} />
            <View style={{ flex: 1 }}>
              <Text style={[look.label, { minHeight: 26, paddingRight: 40 }]}>Pet passport</Text>
              <Text style={look.name}>{pet.name}</Text>
              <Text style={{ marginTop: 2, color: PAPER.soft }}>{subtitle}</Text>
            </View>
          </View>
          <View style={{ gap: 10, marginTop: 16 }}>
            {rows.map((r) => (
              <View key={r.label} accessible style={{ flexDirection: "row", gap: 8 }}>
                <Text style={[look.label, { width: 104 }]}>{r.label}</Text>
                <Text style={{ flex: 1, fontWeight: "600", color: PAPER.ink }}>{r.value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View accessibilityRole="tablist" style={look.tabs}>
          {PASSPORT_TABS.map((t) => (
            <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: t === tab }} onPress={() => onTab(t)} style={[look.tab, t === tab && { backgroundColor: PAPER.tab }]}>
              <Text style={[look.label, { color: t === tab ? PAPER.ink : PAPER.tabText }]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {/* While the menu is open, a tap elsewhere on the card closes it (the screen does the same around the card). */}
        {menu ? <Pressable accessibilityLabel="Close menu" onPress={() => onMenu(false)} style={StyleSheet.absoluteFill} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More options for ${pet.name}`}
          accessibilityState={{ expanded: menu }}
          onPress={() => onMenu(!menu)}
          style={[look.more, menu && { backgroundColor: PAPER.pressed }]}>
          <Icon name="more" size={22} color={PAPER.icon} />
        </Pressable>
        {menu ? (
          <View style={look.menu}>
            {actions.map((a) => (
              <Pressable
                key={a.label}
                accessibilityRole="button"
                onPress={() => {
                  onMenu(false);
                  a.onPress();
                }}
                style={[look.action, a.danger && { borderTopWidth: 1, borderTopColor: PAPER.line }]}>
                <Icon name={a.icon} size={18} color={a.danger ? C.danger : PAPER.icon} />
                <Text style={{ flex: 1, fontWeight: "600", color: a.danger ? C.danger : PAPER.icon }}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      <View style={look.clip} pointerEvents="none" />
    </View>
  );
}

const look = themed(() => StyleSheet.create({
  cover: { zIndex: 2, padding: 12, paddingTop: 20, borderRadius: 28, borderWidth: 1, borderColor: PAPER.coverLine, backgroundColor: PAPER.cover, boxShadow: "0px 8px 24px rgba(92, 66, 37, 0.09)" },
  clip: { position: "absolute", top: 8, alignSelf: "center", width: 48, height: 20, borderRadius: 6, backgroundColor: PAPER.clip },
  page: { borderRadius: 22, backgroundColor: PAPER.page },
  top: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 18, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" },
  stamp: { position: "absolute", top: -14, right: -20, transform: [{ rotate: "15deg" }] },
  who: { flexDirection: "row", alignItems: "center", gap: 14, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: PAPER.line },
  camera: { position: "absolute", right: -5, bottom: -5, width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: PAPER.page, alignItems: "center", justifyContent: "center", backgroundColor: C.green },
  label: { fontSize: 14, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase", color: PAPER.label },
  name: { fontSize: 29, fontWeight: "700", letterSpacing: -0.7, color: PAPER.ink },
  tabs: { flexDirection: "row", gap: 4, padding: 8, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, backgroundColor: PAPER.tabs },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  more: { position: "absolute", top: 8, right: 8, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  menu: { position: "absolute", top: 56, right: 8, width: 200, padding: 6, borderRadius: 16, borderWidth: 1, borderColor: PAPER.menuLine, backgroundColor: PAPER.page, boxShadow: "0px 8px 24px rgba(92, 66, 37, 0.18)" },
  action: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingHorizontal: 10 },
}));
