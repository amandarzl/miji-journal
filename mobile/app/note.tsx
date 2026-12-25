import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Modal, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { groupByDay } from "@/src/features/care/logic";
import { addCollection, deleteMoment, fetchCollections, fetchEntries, fetchMoment, replacePhoto, updateMoment, type Collection, type Moment } from "@/src/features/moments/api";
import { Attachments } from "@/src/features/moments/Attachments";
import { NotePhotos } from "@/src/features/moments/NotePhotos";
import { usePets } from "@/src/features/pets/PetProvider";
import { useTimeOf } from "@/src/features/settings/prefs";
import { supabase } from "@/src/lib/supabase";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
import { Button, ErrorText, Field, IconButton, styles } from "@/src/ui";

const dayOf = (at: string) => groupByDay([{ logged_at: at }])[0].label;

/** Read one Journal note and the entries added to it. Its writer can change it from the ··· menu. */
export default function Note() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { pets } = usePets();
  const { session } = useAuth();
  const timeOf = useTimeOf();
  const [note, setNote] = useState<Moment | null | undefined>(undefined); // undefined while loading
  const [entries, setEntries] = useState<Moment[]>([]);
  const [writer, setWriter] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<"menu" | "rename" | "collection" | null>(null);
  const [draft, setDraft] = useState("");
  const [collections, setCollections] = useState<Collection[]>([]);
  const [picked, setPicked] = useState<string[] | null>(null); // selected entry ids; null when not selecting
  const selecting = picked !== null;

  // Android's back button leaves select mode first.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setPicked(null);
      return true;
    });
    return () => sub.remove();
  }, [selecting]);

  const load = useCallback(async () => {
    const found = await fetchMoment(id);
    const added = found ? await fetchEntries(found.id) : [];
    setNote(found);
    setEntries(added);
    setError("");
    if (!found) return;
    const { data } = await supabase.rpc("list_pet_members", { p_pet_id: found.pet_id });
    const people = (data ?? []) as { member_id: string; member_name: string | null; member_email: string }[];
    const person = people.find((m) => m.member_id === found.posted_by);
    setWriter(person?.member_name || person?.member_email || "Someone");
  }, [id]);

  // Re-read when coming back from editing or adding.
  useFocusEffect(
    useCallback(() => {
      load().catch((e: Error) => {
        setError(e.message);
        setNote((now) => now ?? null);
      });
    }, [load]),
  );

  if (note === undefined) return <ActivityIndicator color={C.green} style={{ marginTop: insets.top + 60 }} />;
  if (!note) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingHorizontal: 20, backgroundColor: C.journal }]}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} bg={C.card} />
        <ErrorText>{error || "This note no longer exists."}</ErrorText>
      </View>
    );
  }

  const pet = pets.find((p) => p.id === note.pet_id);
  const mine = note.posted_by === session?.user.id;
  const canDelete = mine || pet?.owner_id === session?.user.id;
  const title = note.title ?? "Untitled note";

  const remove = (row: Moment, what: "note" | "entry") =>
    Alert.alert(`Delete ${what}?`, "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deleteMoment(row);
          if (err) return Alert.alert("Could not delete", err);
          if (what === "note") router.back();
          else await load().catch((e: Error) => setError(e.message));
        },
      },
    ]);

  const change = async (values: Parameters<typeof updateMoment>[1]) => {
    const err = await updateMoment(note.id, values);
    if (err) return Alert.alert("Could not save", err);
    setOpen(null);
    await load().catch((e: Error) => setError(e.message));
  };

  const chooseCollection = async () => {
    setDraft("");
    setOpen("collection");
    try {
      setCollections(await fetchCollections(note.pet_id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load collections.");
    }
  };

  const newCollection = async () => {
    const name = draft.trim();
    if (!name) return;
    const made = await addCollection(note.pet_id, name);
    if ("error" in made) return Alert.alert("Could not add", made.error);
    setDraft("");
    await change({ collection_id: made.id });
  };

  const item = (label: string, icon: IconName, onPress: () => void, color: string = C.ink) => (
    <Pressable accessibilityRole="menuitem" onPress={onPress} style={view.item}>
      <Text style={{ fontSize: 16, color }}>{label}</Text>
      <Icon name={icon} size={20} color={color} />
    </Pressable>
  );

  const toggle = (rowId: string) => setPicked((now) => (now?.includes(rowId) ? now.filter((x) => x !== rowId) : [...(now ?? []), rowId]));

  // The time with a line running down to the next entry, or a circle to tick while selecting.
  const block = (row: Moment) => {
    const on = picked?.includes(row.id) ?? false;
    return (
      <Pressable
        disabled={!selecting && !mine}
        accessibilityRole={selecting ? "checkbox" : undefined}
        accessibilityState={selecting ? { checked: on } : undefined}
        accessibilityHint={!selecting && mine ? (row.parent_id ? "Edits this entry. Long press to delete" : "Edits this note") : undefined}
        onPress={() => (selecting ? toggle(row.id) : router.push({ pathname: "/moment", params: { id: row.id } }))}
        onLongPress={!selecting && row.parent_id ? () => remove(row, "entry") : undefined}
        style={view.entry}>
        <View style={view.side}>
          {selecting ? (
            <View style={[view.tick, on && { backgroundColor: C.green, borderColor: C.green }]}>{on ? <Icon name="check" size={14} color="#fff" /> : null}</View>
          ) : (
            <>
              <Text style={[styles.muted, view.time]}>{timeOf(row.created_at)}</Text>
              <View style={view.thread} />
            </>
          )}
        </View>
        <View pointerEvents={selecting ? "none" : "auto"} style={{ flex: 1, gap: 10, paddingBottom: 22 }}>
          <NotePhotos urls={row.urls} label={title} onCrop={row.posted_by === session?.user.id ? (i, uri) => replacePhoto(row, i, uri, session.user.id).then(load) : undefined} />
          <Attachments audio={row.audio_path ? { url: row.audioUrl, seconds: row.audio_seconds ?? 0 } : null} song={row.song} link={row.link} />
          {row.caption ? (
            <Text selectable={!selecting} style={view.words}>
              {row.caption}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  // A day heading whenever the next entry is from a different day.
  const rows = [note, ...entries];
  const several = rows.length > 1;
  const chosen = rows.filter((r) => picked?.includes(r.id));

  const shareChosen = () => {
    setPicked(null);
    router.push({ pathname: "/share", params: { id: note.id, entries: chosen.map((r) => r.id).join(",") } });
  };

  const removeChosen = () => {
    const whole = chosen.length === rows.length;
    // The other entries belong to the first one, so it can't be removed on its own.
    if (!whole && chosen.some((r) => r.id === note.id)) {
      return Alert.alert("The first entry is the note itself", "Unselect it, or select every entry to delete the whole note.");
    }
    Alert.alert(whole ? "Delete the whole note?" : `Remove ${chosen.length} ${chosen.length === 1 ? "entry" : "entries"}?`, "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: whole ? "Delete" : "Remove",
        style: "destructive",
        onPress: async () => {
          for (const row of whole ? [note] : chosen) {
            const err = await deleteMoment(row);
            if (err) {
              Alert.alert("Could not delete", err);
              break;
            }
            if (whole) return router.back();
          }
          setPicked(null);
          await load().catch((e: Error) => setError(e.message));
        },
      },
    ]);
  };

  const action = (label: string, icon: IconName, onPress: () => void, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={[view.action, off && { opacity: 0.35 }]}>
      <Icon name={icon} size={24} color={C.greenText} />
      <Text style={{ fontSize: 13, color: C.greenText }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.screen, { padding: 0, paddingTop: insets.top, backgroundColor: C.journal }]}>
      {picked ? (
        <View style={[styles.row, view.bar, { paddingHorizontal: 20 }]}>
          <Text style={{ fontSize: 20, fontWeight: "700" }}>{chosen.length} selected</Text>
          <Pressable accessibilityRole="button" onPress={() => setPicked(null)} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ fontWeight: "600", color: C.link }}>cancel</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.row, view.bar, { paddingHorizontal: 16 }]}>
          <IconButton icon="back" label="Back" onPress={() => router.back()} />
          <View style={view.pill}>
            {several ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Select entries" onPress={() => setPicked([])} style={view.select}>
                <View style={view.selectRing}>
                  <Icon name="check" size={13} color={C.greenText} />
                </View>
              </Pressable>
            ) : (
              <IconButton icon="send" label="Share this note" onPress={() => router.push({ pathname: "/share", params: { id: note.id } })} />
            )}
            {canDelete ? (
              <>
                <View style={view.divider} />
                <IconButton icon="more" label="More" onPress={() => setOpen("menu")} />
              </>
            ) : null}
          </View>
        </View>
      )}

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: selecting ? 24 : insets.bottom + 32 }}>
        {note.location ? <Text style={[styles.muted, { marginTop: 8 }]}>{note.location}</Text> : null}
        <Text style={[styles.h1, { fontSize: 26, marginTop: 4 }]}>{title}</Text>
        {mine ? null : <Text style={styles.muted}>by {writer}</Text>}
        {error ? <ErrorText>{error}</ErrorText> : null}

        {rows.map((row, i) => (
          <View key={row.id}>
            {i === 0 || dayOf(row.created_at) !== dayOf(rows[i - 1].created_at) ? (
              <>
                <Text style={{ fontWeight: "700", marginTop: i ? 0 : 24 }}>{dayOf(row.created_at)}</Text>
                <View style={[view.line, selecting && { backgroundColor: "transparent" }]} />
              </>
            ) : null}
            {block(row)}
          </View>
        ))}

        {mine && !selecting ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/moment", params: { parent: note.id } })} style={[view.entry, { alignItems: "center", minHeight: 44 }]}>
            <View style={[view.time, { paddingLeft: 6 }]}>
              <Icon name="plus" size={22} color={C.muted} />
            </View>
            <Text style={styles.muted}>add to note</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {selecting ? (
        <View style={[view.actions, { paddingBottom: insets.bottom + 8 }]}>
          {action("share", "send", shareChosen, !chosen.length)}
          {canDelete ? action("remove entries", "trash", removeChosen, !chosen.length) : null}
        </View>
      ) : null}

      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable accessibilityLabel="Close" onPress={() => setOpen(null)} style={view.shade}>
          {open === "menu" ? (
            <Pressable style={[view.menu, { top: insets.top + 62 }]}>
              {mine ? (
                <>
                  {item("edit", "pen", () => {
                    setOpen(null);
                    router.push({ pathname: "/moment", params: { id: note.id } });
                  })}
                  {item("rename", "edit", () => {
                    setDraft(note.title ?? "");
                    setOpen("rename");
                  })}
                  <View style={view.rule} />
                  {item("add to collection…", "addTo", chooseCollection)}
                  <View style={view.rule} />
                </>
              ) : null}
              {item(
                "delete note",
                "trash",
                () => {
                  setOpen(null);
                  remove(note, "note");
                },
                C.danger,
              )}
            </Pressable>
          ) : open ? (
            <Pressable style={[view.dialog, { marginTop: insets.top + 90 }]}>
              {open === "rename" ? (
                <>
                  <Field label="Name this note" value={draft} onChangeText={setDraft} maxLength={90} autoFocus placeholder="Untitled note" />
                  <Button title="Save" disabled={!draft.trim() && !note.caption && !note.urls.length && !note.audio_path && !note.song && !note.link} onPress={() => change({ title: draft.trim() || null })} />
                </>
              ) : (
                <>
                  <Text style={styles.label}>Add to collection</Text>
                  <ScrollView style={{ maxHeight: 220 }}>
                    {[{ id: null, name: "No collection" }, ...collections].map((c) => (
                      <Pressable key={c.id ?? "none"} accessibilityRole="button" onPress={() => change({ collection_id: c.id })} style={view.item}>
                        <Text>{c.name}</Text>
                        {note.collection_id === c.id ? <Icon name="check" color={C.green} /> : null}
                      </Pressable>
                    ))}
                  </ScrollView>
                  <Field label="New collection" value={draft} onChangeText={setDraft} maxLength={40} placeholder="Name it" />
                  <Button title="Add and use it" secondary disabled={!draft.trim()} onPress={newCollection} />
                </>
              )}
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const view = themed(() => StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", borderRadius: 26, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 4 },
  divider: { width: 1, height: 22, backgroundColor: C.line },
  bar: { justifyContent: "space-between", minHeight: 60, paddingVertical: 8 },
  select: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  selectRing: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: C.greenText, alignItems: "center", justifyContent: "center" },
  line: { width: 1, height: 18, marginLeft: 16, marginVertical: 8, backgroundColor: C.inputLine },
  side: { width: 58 },
  thread: { flex: 1, width: 1, marginLeft: 16, marginTop: 8, marginBottom: 8, backgroundColor: C.inputLine },
  tick: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: C.muted, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", paddingTop: 10, borderTopWidth: 1, borderTopColor: C.inputLine },
  action: { flex: 1, alignItems: "center", gap: 4, minHeight: 52 },
  entry: { flexDirection: "row", gap: 10 },
  time: { width: 58, fontSize: 12 },
  words: { fontFamily: "SpaceMono", fontSize: 13, lineHeight: 20 },
  shade: { flex: 1, backgroundColor: "rgba(36, 55, 47, 0.25)" },
  menu: { position: "absolute", right: 16, width: 270, borderRadius: 22, backgroundColor: C.card, paddingVertical: 6, ...SHADOW.raised },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, paddingHorizontal: 18 },
  rule: { height: 1, backgroundColor: C.line, marginVertical: 4 },
  dialog: { marginHorizontal: 20, borderRadius: 24, padding: 18, backgroundColor: C.card, ...SHADOW.raised },
}));
