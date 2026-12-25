import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, Pressable, RefreshControl, ScrollView, StyleSheet, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { dateKey, groupByDay } from "@/src/features/care/logic";
import { addCollection, deleteCollection, deleteMoment, fetchCollections, fetchEntryCounts, fetchMoments, replacePhoto, type Collection, type Moment } from "@/src/features/moments/api";
import { Attachments } from "@/src/features/moments/Attachments";
import { NotePhotos } from "@/src/features/moments/NotePhotos";
import { CalendarSheet } from "@/src/features/moments/CalendarSheet";
import { usePets, type Pet } from "@/src/features/pets/PetProvider";
import { SwitchPetSheet } from "@/src/features/pets/SwitchPetSheet";
import { useTimeOf } from "@/src/features/settings/prefs";
import { Icon, type IconName } from "@/src/Icon";
import { supabase } from "@/src/lib/supabase";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
import { Button, ErrorText, Field, LoadError, NoPet, styles } from "@/src/ui";

const PAGE = 30;
const ALL = 1000; // searching or jumping to an old day looks through this many of the newest notes
const CELL = 44; // one day in the date strip
const COMPACT = 36; // the one-line header shown while scrolling down

export default function Journal() {
  useTheme();
  const { pet, error: petsError, retry } = usePets();

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return <NoPet title="Journal" message="Add a pet to start their journal." onAdd={() => router.push("/pet-form")} />;
  }

  // The key starts each pet with its own list.
  return <Notes key={pet.id} pet={pet} />;
}

function Circle({ icon, label, onPress, on }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: on }} onPress={onPress} style={[page.circle, on && { backgroundColor: C.pill }]}>
      <Icon name={icon} size={20} color={C.greenText} />
    </Pressable>
  );
}

function Notes({ pet }: { pet: Pet }) {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const timeOf = useTimeOf();
  const [moments, setMoments] = useState<Moment[]>([]);
  const [total, setTotal] = useState(0);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [counts, setCounts] = useState<Record<string, number>>({}); // entries added to each note
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<string | null>(null); // collection id
  const [showCollections, setShowCollections] = useState(false);
  const [newName, setNewName] = useState<string | null>(null); // not null while creating a collection
  const [switching, setSwitching] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [calendar, setCalendar] = useState(false);
  const filtering = Boolean(query.trim());
  const fetchLimit = filtering ? ALL : limit;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState(""); // day of the note at the top, YYYY-MM-DD; "" means today
  const [hidden, setHidden] = useState(false); // the header slides away while scrolling down
  const [headerHeight, setHeaderHeight] = useState(0);
  const [stripWidth, setStripWidth] = useState(0);
  const [slide] = useState(() => new Animated.Value(0));
  const list = useRef<ScrollViewInstance>(null);
  const strip = useRef<ScrollViewInstance>(null);
  const tops = useRef<Record<string, number>>({}); // where each day starts in the list
  const lastY = useRef(0);
  const jumping = useRef(false); // a tap scrolled the list: keep the tapped day highlighted
  const wanted = useRef(""); // a day to jump to once it has loaded

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, folders, members, added] = await Promise.all([
        fetchMoments(pet.id, fetchLimit, selected),
        fetchCollections(pet.id),
        supabase.rpc("list_pet_members", { p_pet_id: pet.id }),
        fetchEntryCounts(pet.id),
      ]);
      setCounts(added);
      setMoments(list.moments);
      setTotal(list.total);
      setCollections(folders);
      // Names are a nicety: without them the note still shows.
      const people = (members.data ?? []) as { member_id: string; member_name: string | null; member_email: string }[];
      setNames(Object.fromEntries(people.map((m) => [m.member_id, m.member_name || m.member_email])));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the journal.");
    }
    setLoading(false);
  }, [pet.id, fetchLimit, selected]);

  // Reload when coming back, which is also when a new note appears.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const words = query.trim().toLowerCase();
  const visible = moments.filter((m) => `${m.title ?? ""}\n${m.caption ?? ""}\n${m.location ?? ""}`.toLowerCase().includes(words));
  const now = new Date();
  const today = dateKey(now);
  const daysWithNotes = new Set(moments.map((m) => dateKey(new Date(m.created_at))));
  // Every day from the oldest note (at least a month back) up to tomorrow.
  const oldest = moments.length ? new Date(moments[moments.length - 1].created_at) : now;
  const back = Math.max(30, Math.round((+new Date(now.getFullYear(), now.getMonth(), now.getDate()) - +new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate())) / 86400000));
  const days = Array.from({ length: back + 2 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i));
  const shown = active || today;
  const shownIndex = days.findIndex((d) => dateKey(d) === shown);
  const shownDate = new Date(`${shown}T12:00`);
  const sections = groupByDay(visible.map((m) => ({ ...m, logged_at: m.created_at }))).map((g) => ({ day: g.day, title: g.label, data: g.logs }));
  const pinned = showCollections || searching || Boolean(error); // never hide an open panel
  const away = hidden && !pinned;

  useEffect(() => {
    Animated.timing(slide, { toValue: away ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [away, slide]);

  // Keep the highlighted day in view, near the middle of the strip.
  useEffect(() => {
    if (stripWidth && shownIndex >= 0) {
      const x = Math.min(shownIndex * CELL - stripWidth / 2 + CELL / 2, days.length * CELL - stripWidth);
      strip.current?.scrollTo({ x: Math.max(0, x), animated: true });
    }
  }, [shownIndex, stripWidth, days.length]);

  const scrollToDay = (key: string) => {
    const top = tops.current[key];
    if (top === undefined) return false;
    jumping.current = true;
    wanted.current = "";
    setActive(key);
    setHidden(false);
    list.current?.scrollTo({ y: Math.max(0, top - headerHeight), animated: true });
    return true;
  };

  // The calendar can pick a day that is older than what is loaded.
  const jumpTo = (key: string) => {
    setSearching(false);
    setQuery("");
    if (!filtering && scrollToDay(key)) return;
    wanted.current = key;
    setLimit(ALL);
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = nativeEvent.contentOffset.y;
    const end = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height;
    const moved = y - lastY.current;
    lastY.current = y;

    // A full page means there may be older notes.
    if (end - y < 400 && !filtering && !loading && moments.length === limit) setLimit(limit + PAGE);
    if (jumping.current) return;

    const top = y <= 10;
    // The bounce past the bottom is not the reader scrolling back up.
    if (top) setHidden(false);
    else if (y < end && moved > 4) setHidden(true);
    else if (y < end && moved < -4) setHidden(false);

    const line = y + (away ? insets.top + COMPACT : headerHeight) + 24;
    const reached = sections.filter((s) => (tops.current[s.day] ?? Infinity) <= line).pop();
    setActive(top ? "" : (reached?.day ?? sections[0]?.day ?? ""));
  };

  const canDelete = (m: Moment) => m.posted_by === session?.user.id || pet.owner_id === session?.user.id;
  const current = collections.find((c) => c.id === selected);
  const write = () => router.push({ pathname: "/moment", params: selected ? { collection: selected } : {} });

  const createCollection = async () => {
    if (!newName?.trim()) return setError("Enter a collection name.");
    const result = await addCollection(pet.id, newName);
    if ("error" in result) return setError(result.error);
    setError("");
    setNewName(null);
    setSelected(result.id); // which reloads
  };

  const confirmDeleteCollection = (c: Collection) =>
    Alert.alert(`Delete “${c.name}”?`, "Its notes stay in the Journal.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deleteCollection(c.id);
          if (err) return Alert.alert("Could not delete", err);
          if (selected === c.id) setSelected(null);
          else load();
        },
      },
    ]);

  const confirmDelete = (moment: Moment) =>
    Alert.alert("Delete note?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deleteMoment(moment);
          if (err) Alert.alert("Could not delete", err);
          else load();
        },
      },
    ]);

  const note = (item: Moment) => {
    const who = item.posted_by === session?.user.id ? null : (names[item.posted_by ?? ""] ?? "Someone");
    const entries = 1 + (counts[item.id] ?? 0); // the note itself is the first
    return (
      <Pressable
        key={item.id}
        accessibilityRole="button"
        accessibilityHint={canDelete(item) ? "Opens the note. Long press to delete" : "Opens the note"}
        onPress={() => router.push({ pathname: "/note", params: { id: item.id } })}
        onLongPress={canDelete(item) ? () => confirmDelete(item) : undefined}
        style={page.note}>
        <View style={page.side}>
          <Text style={[styles.muted, page.time]}>{timeOf(item.created_at)}</Text>
          {entries > 1 ? (
            <View accessible accessibilityLabel={`${entries} entries`} style={page.count}>
              <Text style={[styles.muted, { fontSize: 12 }]}>1/{entries}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <NotePhotos urls={item.urls} label={item.title ?? `Photo of ${pet.name}`} onCrop={item.posted_by === session?.user.id ? (i, uri) => replacePhoto(item, i, uri, session.user.id).then(load) : undefined} />
          <Attachments audio={item.audio_path ? { url: item.audioUrl, seconds: item.audio_seconds ?? 0 } : null} song={item.song} link={item.link} />
          {item.title ? <Text style={page.title}>{item.title}</Text> : null}
          {item.caption ? <Text style={page.words}>{item.caption}</Text> : null}
          {who ? <Text style={[styles.muted, { fontSize: 13 }]}>by {who}</Text> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.journal }}>
      <ScrollView
        ref={list}
        contentContainerStyle={{ paddingTop: headerHeight, paddingHorizontal: 20, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} progressViewOffset={headerHeight} />}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          jumping.current = false;
        }}>
        {sections.map((section) => (
          <View
            key={section.day}
            onLayout={(e) => {
              tops.current[section.day] = e.nativeEvent.layout.y;
              if (wanted.current === section.day) scrollToDay(section.day);
            }}>
            <View style={[styles.row, { gap: 12, marginTop: 14, marginBottom: 10 }]}>
              <Text style={{ fontWeight: "600" }}>{section.title}</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
            </View>
            {section.data.map(note)}
          </View>
        ))}
        {sections.length || loading || error ? null : (
          <View style={page.empty}>
            <Text style={{ fontWeight: "700" }}>{filtering ? "No matching notes" : current ? "No notes in this collection" : "A space for your memories"}</Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>{filtering ? "Try another search." : `Add a photo or write a few words about your time with ${pet.name}.`}</Text>
          </View>
        )}
      </ScrollView>

      <Animated.View
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        pointerEvents={away ? "none" : "auto"}
        style={[
          page.header,
          { paddingTop: insets.top + 12, opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -headerHeight] }) }] },
        ]}>
        <View style={[styles.row, { gap: 12, marginBottom: 2 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.h1, { marginBottom: 0 }]}>Journal</Text>
            <Text style={styles.muted}>
              {total} {total === 1 ? "note" : "notes"} · {current?.name ?? pet.name}
            </Text>
          </View>
          <Circle icon="folder" label="Collections" on={showCollections} onPress={() => setShowCollections(!showCollections)} />
          <Circle icon="pets" label={`Switch pet, currently ${pet.name}`} onPress={() => setSwitching(true)} />
        </View>

        {showCollections ? (
          <View style={{ marginTop: 10 }}>
            <Text style={[styles.eyebrow, { marginBottom: 8 }]}>Collections</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {collections.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selected === c.id }}
                  accessibilityHint="Long press to delete"
                  onPress={() => setSelected(selected === c.id ? null : c.id)}
                  onLongPress={() => confirmDeleteCollection(c)}
                  style={[page.chip, selected === c.id && styles.cardSelected]}>
                  <Text style={{ fontWeight: "600" }}>{c.name}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={() => setNewName(newName === null ? "" : null)} style={[page.chip, styles.row, { gap: 4, borderStyle: "dashed" }]}>
                <Icon name={newName === null ? "plus" : "close"} size={16} color={C.greenText} />
                <Text style={{ color: C.greenText }}>{newName === null ? "New collection" : "Cancel"}</Text>
              </Pressable>
            </View>
            {newName !== null ? (
              <View style={{ marginTop: 12 }}>
                <Field label="Collection name" value={newName} onChangeText={setNewName} maxLength={40} autoFocus placeholder="e.g. Weekend walks" onSubmitEditing={createCollection} />
                <Button title="Create collection" onPress={createCollection} />
              </View>
            ) : null}
          </View>
        ) : null}
        {searching ? (
          <View style={{ marginTop: 12 }}>
            <Field label="Search notes" value={query} onChangeText={setQuery} autoFocus returnKeyType="search" placeholder="A title or a little detail…" />
          </View>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <View style={[styles.row, { gap: 4, marginTop: 6, paddingBottom: 6 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open calendar" onPress={() => setCalendar(true)} style={[styles.row, { gap: 2, minHeight: 44, paddingRight: 4 }]}>
            <Text style={[styles.muted, { fontWeight: "600" }]}>{shownDate.toLocaleDateString(undefined, { month: "short" })}</Text>
            <Icon name="down" size={16} color={C.muted} />
          </Pressable>
          <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} onLayout={(e) => setStripWidth(e.nativeEvent.layout.width)} style={{ flex: 1 }}>
            {days.map((d) => {
              const key = dateKey(d);
              const has = daysWithNotes.has(key);
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.toLocaleDateString(undefined, { month: "long", day: "numeric" })}${has ? ", has notes" : ""}`}
                  accessibilityState={{ selected: shown === key, disabled: !has }}
                  disabled={!has}
                  onPress={() => jumpTo(key)}
                  style={[page.day, key === today && page.today, shown === key && page.dayOn]}>
                  <Text style={key > today ? { color: C.muted, opacity: 0.5 } : undefined}>{d.getDate()}</Text>
                  {has && key !== today ? <View style={page.dot} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[page.compact, { height: insets.top + COMPACT, paddingTop: insets.top, opacity: slide }]}>
        <Text style={[styles.muted, { fontSize: 13, fontWeight: "600" }]}>
          {current?.name ?? "Journal"} · {shownDate.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
        </Text>
      </Animated.View>

      <View style={page.bottom}>
        <Pressable accessibilityRole="button" onPress={write} style={[page.write, { flex: 1 }]}>
          <Icon name="edit" size={19} color="#fff" />
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>New note</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={searching ? "Close search" : "Search journal"}
          accessibilityState={{ expanded: searching }}
          onPress={() => {
            setSearching(!searching);
            setQuery("");
          }}
          style={page.search}>
          <Icon name={searching ? "close" : "search"} size={22} color={C.greenText} />
        </Pressable>
      </View>
      <SwitchPetSheet visible={switching} onClose={() => setSwitching(false)} />
      {calendar ? (
        <CalendarSheet
          petId={pet.id}
          collectionId={selected}
          title={current?.name ?? "Journal"}
          onClose={() => setCalendar(false)}
          onPick={(picked) => {
            setCalendar(false);
            jumpTo(picked);
          }}
        />
      ) : null}
    </View>
  );
}

const page = themed(() => StyleSheet.create({
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  empty: { marginTop: 20, padding: 20, borderRadius: 20, borderWidth: 1, borderStyle: "dashed", borderColor: C.inputLine },
  note: { flexDirection: "row", gap: 8, marginBottom: 14 },
  side: { width: 58, gap: 6, alignItems: "flex-start" },
  time: { paddingTop: 2, fontSize: 12 },
  count: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, borderWidth: 1, borderColor: C.inputLine, backgroundColor: C.selected },
  title: { fontSize: 15, fontWeight: "600" },
  words: { fontFamily: "SpaceMono", fontSize: 12, lineHeight: 18 },
  header: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 20, backgroundColor: C.journal },
  compact: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center", backgroundColor: C.journal },
  day: { width: CELL, height: CELL, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  today: { borderRadius: CELL / 2, borderColor: C.green },
  dayOn: { backgroundColor: C.selected },
  dot: { position: "absolute", bottom: 5, width: 4, height: 4, borderRadius: 2, backgroundColor: C.green },
  bottom: { position: "absolute", left: 20, right: 20, bottom: 14, flexDirection: "row", gap: 10 },
  search: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line, backgroundColor: C.card, ...SHADOW.soft },
  write: { minHeight: 50, borderRadius: 25, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: C.green, ...SHADOW.raised },
}));
