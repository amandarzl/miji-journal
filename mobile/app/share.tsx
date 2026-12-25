import { File, Paths } from "expo-file-system";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, PixelRatio, Pressable, ScrollView, StyleSheet, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type Svg from "react-native-svg";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { fetchEntries, fetchMoment, isVideo, type Moment } from "@/src/features/moments/api";
import { Card, LOOKS, SIZES, STYLES, type CardProps, type Look, type Size } from "@/src/features/share/card";
import { useTimeOf } from "@/src/features/settings/prefs";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
import { ErrorText, IconButton } from "@/src/ui";

const PANELS = [
  { key: "paper", icon: "palette" },
  { key: "look", icon: "looks" },
  { key: "details", icon: "details" },
  { key: "photos", icon: "photos" },
  { key: "size", icon: "size" },
] satisfies { key: string; icon: IconName }[];
type Panel = (typeof PANELS)[number]["key"];

const PAPERS = [
  { key: "#2f4a3f", name: "Green" },
  { key: "photo", name: "Your photo" },
  { key: "#ffffff", name: "White" },
  { key: "#5b4a38", name: "Brown" },
];
// The colour wheel: each hue in a pale, a middle and a deep shade.
const COLOURS = [
  "#fdeaea", "#fdf0e0", "#fbf6dc", "#e9f5e1", "#e0f2f1", "#e3edfb", "#efe6fa", "#fae6f1",
  "#e88c8c", "#e8a967", "#e0c65a", "#8fbf74", "#67b3ad", "#7ba3da", "#a68ad1", "#d588b4",
  "#7d2f35", "#7d4a22", "#6b5a14", "#31513e", "#1f5450", "#2c4470", "#4a356f", "#6e2f55",
];

/** Share one note, or the entries picked from it, as a picture in the style you pick. */
export default function ShareNote() {
  useTheme();
  const { id, entries } = useLocalSearchParams<{ id: string; entries?: string }>(); // entries: ids joined by commas
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const timeOf = useTimeOf();
  const svg = useRef<Svg>(null);
  const [note, setNote] = useState<Moment | null>(null);
  const [all, setAll] = useState<string[]>([]); // every photo of the note and its entries
  const [left, setLeft] = useState<number[]>([]); // photos switched off
  const [error, setError] = useState("");
  const [page, setPage] = useState<number>(STYLES.indexOf("polaroid"));
  const [customise, setCustomise] = useState(false);
  const [panel, setPanel] = useState<Panel>("paper");
  const [paper, setPaper] = useState(PAPERS[0].key);
  const [wheel, setWheel] = useState(false);
  const [look, setLook] = useState<Look>("original");
  const [size, setSize] = useState<Size>("post");
  const [showDate, setShowDate] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [busy, setBusy] = useState(false);
  const pager = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    (async () => {
      const found = await fetchMoment(id);
      if (!found) throw new Error("This note no longer exists.");
      const rows = [found, ...(await fetchEntries(found.id))];
      const wanted = entries?.split(",");
      const chosen = wanted ? rows.filter((r) => wanted.includes(r.id)) : rows;
      if (!chosen.length) throw new Error("Those entries no longer exist.");
      setAll(chosen.flatMap((m) => m.urls).filter((u): u is string => Boolean(u) && !isVideo(u!))); // a picture can’t hold a video
      // Picked entries bring their own words and time; the title and place stay the note's.
      setNote(
        wanted
          ? { ...found, created_at: chosen[0].created_at, location: chosen[0].location ?? found.location, caption: chosen.map((r) => r.caption).filter(Boolean).join(" ") || null }
          : found,
      );
    })().catch((e: Error) => setError(e.message));
  }, [id, entries]);

  const photos = all.filter((_, i) => !left.includes(i));
  const made = note ? new Date(note.created_at) : null;
  const two = (n: number) => String(n).padStart(2, "0");
  const card: Omit<CardProps, "style"> | null = note
    ? {
        size,
        look,
        paper,
        photos,
        title: note.title ?? "",
        words: note.caption ?? "",
        date: showDate && made ? `${two(made.getMonth() + 1)}.${two(made.getDate())}.${two(made.getFullYear() % 100)} ${timeOf(note.created_at)}` : "",
        place: showPlace ? (note.location ?? "") : "",
      }
    : null;

  // The card as large as fits between the top bar and the controls.
  const room = Math.max(220, window.height - insets.top - insets.bottom - (customise ? 420 : 260));
  const width = Math.min(window.width - 64, (room * 1000) / SIZES[size]);

  const share = async () => {
    if (!svg.current) return;
    setBusy(true);
    try {
      // No size is passed: the iPhone would still draw at the on-screen size, in a corner of the bigger picture.
      const base64 = await new Promise<string>((resolve) => svg.current!.toDataURL(resolve));
      const file = new File(Paths.cache, "miji-note.png");
      file.create({ overwrite: true });
      await file.write(base64.replace(/\s/g, ""), { encoding: "base64" });
      await Sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png" });
    } catch (e) {
      Alert.alert("Couldn’t share", e instanceof Error ? e.message : "Try again.");
    }
    setBusy(false);
  };

  const choice = (selected: boolean, label: string, onPress: () => void, child: React.ReactNode) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={sheet.choice}>
      <View style={[sheet.ring, selected && { borderColor: C.green }]}>{child}</View>
      <Text style={[sheet.small, selected && { color: C.green, fontWeight: "700" }]}>{label}</Text>
    </Pressable>
  );

  const options = () => {
    if (panel === "paper") {
      return (
        <>
          {PAPERS.filter((o) => o.key !== "photo" || all.length).map((o) =>
            choice(paper === o.key, o.name, () => setPaper(o.key), <View style={[sheet.dot, { backgroundColor: o.key === "photo" ? C.sand : o.key }]}>{o.key === "photo" ? <Icon name="photos" color={C.sandInk} /> : null}</View>),
          )}
          {choice(
            !PAPERS.some((o) => o.key === paper),
            "More",
            () => setWheel(true),
            <View style={[sheet.dot, { flexDirection: "row", flexWrap: "wrap", overflow: "hidden" }]}>
              {["#e88c8c", "#e0c65a", "#a68ad1", "#67b3ad"].map((c) => (
                <View key={c} style={{ width: "50%", height: "50%", backgroundColor: c }} />
              ))}
            </View>,
          )}
        </>
      );
    }
    if (panel === "look") {
      return (Object.keys(LOOKS) as Look[]).map((k) =>
        choice(
          look === k,
          k,
          () => setLook(k),
          photos.length ? <Card {...card!} photos={[photos[0]]} style="full" size="square" look={k} date="" place="" title="" words="" width={56} height={56} /> : <View style={[sheet.dot, { backgroundColor: C.pill }]} />,
        ),
      );
    }
    if (panel === "details") {
      return (
        <>
          {[
            { label: "date", on: showDate, set: setShowDate },
            { label: "place", on: showPlace, set: setShowPlace },
          ].map((o) => (
            <Pressable key={o.label} accessibilityRole="switch" accessibilityState={{ checked: o.on }} onPress={() => o.set(!o.on)} style={[sheet.toggle, o.on && { backgroundColor: C.pill, borderColor: C.green }]}>
              {o.on ? <Icon name="check" size={16} color={C.greenText} /> : null}
              <Text style={{ color: C.greenText }}>{o.label}</Text>
            </Pressable>
          ))}
          {showPlace && note && !note.location ? <Text style={sheet.small}>This note has no location.</Text> : null}
        </>
      );
    }
    if (panel === "photos") {
      if (!all.length) return <Text style={sheet.small}>This note has no photos.</Text>;
      return all.map((uri, i) => {
        const on = !left.includes(i);
        // At least one photo stays on.
        return choice(on, `photo ${i + 1}`, () => setLeft(on ? (photos.length > 1 ? [...left, i] : left) : left.filter((n) => n !== i)), <Image source={{ uri }} style={[sheet.thumb, !on && { opacity: 0.3 }]} />);
      });
    }
    return (Object.keys(SIZES) as Size[]).map((k) =>
      choice(size === k, k, () => setSize(k), <View style={{ width: 40, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" }}><View style={{ width: k === "story" ? 24 : 40, height: k === "story" ? 46 : (40 * Math.min(SIZES[k], 1250)) / 1000, borderWidth: 2, borderRadius: 4, borderColor: size === k ? C.green : C.muted }} /></View>),
    );
  };

  const name = STYLES[page];

  return (
    <View style={{ flex: 1, backgroundColor: C.journal, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
      <View style={sheet.top}>
        <IconButton icon="close" label="Close" onPress={() => router.back()} bg={C.card} />
      </View>
      <Text style={sheet.name}>{name}</Text>

      <View style={{ flex: 1, justifyContent: "center" }}>
        {card ? (
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            // Start on the chosen style, and stay on it when the cards change size.
            onContentSizeChange={() => pager.current?.scrollTo({ x: page * window.width, animated: false })}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / window.width))}
            contentContainerStyle={{ alignItems: "center" }}>
            {STYLES.map((style, i) => (
              <View key={style} style={{ width: window.width, alignItems: "center" }}>
                {/* Only the card on screen and its neighbours are drawn. */}
                {Math.abs(i - page) <= 1 ? (
                  <View style={SHADOW.raised}>
                    <Card {...card} style={style} width={width} />
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : error ? (
          <View style={{ paddingHorizontal: 20 }}>
            <ErrorText>{error}</ErrorText>
          </View>
        ) : (
          <ActivityIndicator color={C.green} />
        )}
      </View>

      {/* The copy that gets saved: off screen, and laid out 1080 pixels wide. */}
      {card ? (
        <View pointerEvents="none" style={{ position: "absolute", left: window.width * 3, top: 0 }}>
          <Card {...card} style={name} width={1080 / PixelRatio.get()} svgRef={svg} />
        </View>
      ) : null}

      <View style={sheet.dots}>
        {STYLES.map((style, i) => (
          <Pressable
            key={style}
            accessibilityRole="button"
            accessibilityLabel={`${style} style`}
            hitSlop={8}
            onPress={() => {
              setPage(i);
              pager.current?.scrollTo({ x: i * window.width, animated: false });
            }}>
            <View style={[sheet.pip, i === page && { backgroundColor: C.green }]} />
          </Pressable>
        ))}
      </View>

      {customise && card ? (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, minHeight: 88 }} contentContainerStyle={sheet.options}>
            {options()}
          </ScrollView>
          <View style={sheet.panels}>
            {PANELS.map((p) => (
              <Pressable key={p.key} accessibilityRole="tab" accessibilityState={{ selected: panel === p.key }} onPress={() => setPanel(p.key)} style={sheet.choice}>
                <View style={[sheet.panelIcon, panel === p.key && { backgroundColor: C.pill }]}>
                  <Icon name={p.icon} size={22} color={C.greenText} />
                </View>
                <Text style={sheet.small}>{p.key}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={sheet.actions}>
        <Pressable accessibilityRole="button" onPress={() => setCustomise(!customise)} style={sheet.action}>
          <Icon name={customise ? "check" : "sliders"} color={C.greenText} />
          <Text style={sheet.actionText}>{customise ? "Done" : "Customise"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!card || busy} onPress={share} style={[sheet.action, { backgroundColor: C.green, borderColor: C.green }, (!card || busy) && { opacity: 0.5 }]}>
          <Icon name="send" color="#fff" />
          <Text style={[sheet.actionText, { color: "#fff" }]}>{busy ? "Preparing…" : "Share"}</Text>
        </Pressable>
      </View>

      <Modal visible={wheel} transparent animationType="fade" onRequestClose={() => setWheel(false)}>
        <Pressable accessibilityLabel="Close" onPress={() => setWheel(false)} style={sheet.shade}>
          <View style={sheet.wheel}>
            {COLOURS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Paper colour ${c}`}
                onPress={() => {
                  setPaper(c);
                  setWheel(false);
                }}
                style={[sheet.swatch, { backgroundColor: c }]}
              />
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const sheet = themed(() => StyleSheet.create({
  top: { paddingHorizontal: 20, alignItems: "flex-start" },
  name: { textAlign: "center", fontSize: 18, marginTop: 4 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 10, paddingVertical: 14 },
  pip: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.inputLine },
  options: { gap: 12, paddingHorizontal: 20, alignItems: "center" },
  choice: { alignItems: "center", gap: 4, minWidth: 56 },
  ring: { borderRadius: 16, borderWidth: 2, borderColor: "transparent", padding: 2, overflow: "hidden" },
  dot: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  thumb: { width: 48, height: 60, borderRadius: 10 },
  small: { fontSize: 12, color: C.muted },
  toggle: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 20, borderRadius: 22, borderWidth: 1, borderColor: C.line },
  panels: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 10 },
  panelIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 20 },
  action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  actionText: { fontSize: 16, fontWeight: "600", color: C.greenText },
  shade: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(36, 55, 47, 0.35)" },
  wheel: { flexDirection: "row", flexWrap: "wrap", gap: 10, width: 8 * 32 + 7 * 10 + 32, maxWidth: "90%", padding: 16, borderRadius: 24, backgroundColor: C.card },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: C.line },
}));
