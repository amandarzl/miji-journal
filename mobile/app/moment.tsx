import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { Attachments } from "@/src/features/moments/Attachments";
import { CameraSheet } from "@/src/features/moments/CameraSheet";
import { Media } from "@/src/features/moments/Media";
import { Viewer } from "@/src/features/moments/Viewer";
import { RecordingBar } from "@/src/features/moments/RecordingBar";
import { fetchMoment, MAX_PHOTOS, saveMoment, searchSongs, type Moment, type NoteAudio, type NotePhoto, type Song } from "@/src/features/moments/api";
import { usePets } from "@/src/features/pets/PetProvider";
import { useTimeOf } from "@/src/features/settings/prefs";
import { C, SHADOW, themed, useTheme } from "@/src/theme";
import { Button, ErrorText, Field, IconButton, styles } from "@/src/ui";

const MAX_VOICE = 300; // seconds

/** The name of the city the phone is in. Null when location is not allowed. */
async function currentPlace(): Promise<string | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const position = (await Location.getLastKnownPositionAsync({ maxAge: 600000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  const [address] = await Location.reverseGeocodeAsync(position.coords);
  return (address?.city ?? address?.subregion ?? address?.region)?.slice(0, 80) ?? "";
}

/** Write a note in the current pet's Journal, edit one with ?id=, or add to one with ?parent=. ?collection=<id> starts a new one there. */
export default function NoteEditor() {
  useTheme();
  const { pet: current, pets } = usePets();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const timeOf = useTimeOf();
  const params = useLocalSearchParams<{ id?: string; collection?: string; parent?: string }>();
  const [existing, setExisting] = useState<Moment | null>(null);
  const [parent, setParent] = useState<Moment | null>(null);
  const [loading, setLoading] = useState(Boolean(params.id || params.parent));
  const [title, setTitle] = useState("");
  const [titling, setTitling] = useState(false);
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<NotePhoto[]>([]);
  const [audio, setAudio] = useState<NoteAudio | null>(null);
  const [song, setSong] = useState<Song | null>(null);
  const [link, setLink] = useState("");
  const [location, setLocation] = useState("");
  const [finding, setFinding] = useState(!params.id); // a new note finds its own place
  const placeChosen = useRef(false); // the writer's own choice is never replaced
  const [at, setAt] = useState<Date | null>(null); // a time the writer picked
  const [openedAt] = useState(() => new Date());
  const [dirty, setDirty] = useState(false);
  const [sheet, setSheet] = useState<"time" | "place" | "music" | "link" | null>(null);
  const [draft, setDraft] = useState("");
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [looking, setLooking] = useState(false); // finding the place, or searching songs
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null); // the photo shown full screen
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recording = useAudioRecorderState(recorder, 100);

  const from = existing ?? parent;
  const pet = from ? pets.find((p) => p.id === from.pet_id) : current;
  const entry = Boolean(params.parent || existing?.parent_id); // an entry has no title of its own
  const when = at ?? (existing ? new Date(existing.created_at) : openedAt);

  useEffect(() => {
    if (!params.parent) return;
    fetchMoment(params.parent)
      .then((note) => (note ? setParent(note) : setError("This note no longer exists.")))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.parent]);

  // Editing: load the note into the form once.
  useEffect(() => {
    if (!params.id) return;
    fetchMoment(params.id)
      .then((note) => {
        if (!note) return setError("This note no longer exists.");
        setExisting(note);
        setTitle(note.title ?? "");
        setTitling(Boolean(note.title));
        setText(note.caption ?? "");
        setLocation(note.location ?? "");
        setSong(note.song);
        setLink(note.link ?? "");
        setAudio(note.audio_path ? { path: note.audio_path, uri: note.audioUrl ?? "", seconds: note.audio_seconds ?? 0 } : null);
        const paths = note.path ? [note.path, ...note.more_paths] : [];
        setPhotos(paths.map((path, i) => ({ path, uri: note.urls[i] ?? "" })));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (params.id) return;
    currentPlace()
      .then((name) => {
        if (name && !placeChosen.current) setLocation(name);
      })
      .catch(() => {}) // no place is fine: it can still be typed
      .finally(() => setFinding(false));
  }, [params.id]);

  const stopRecording = async () => {
    const seconds = recording.durationMillis / 1000;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (recorder.uri) {
      setAudio({ uri: recorder.uri, seconds });
      setDirty(true);
    }
  };

  // A voice note stops by itself at the limit.
  useEffect(() => {
    if (!recording.isRecording) return;
    const timer = setTimeout(
      () => {
        stopRecording().catch(() => setError("Couldn’t save the recording."));
      },
      Math.max(0, MAX_VOICE * 1000 - recording.durationMillis),
    );
    return () => clearTimeout(timer);
  });

  // Android's back button asks before throwing away what was typed.
  useEffect(() => {
    if (!dirty) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      Alert.alert("Discard changes?", "What you wrote here isn’t saved yet.", [
        { text: "Keep writing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => router.back() },
      ]);
      return true;
    });
    return () => back.remove();
  }, [dirty]);

  if (loading) return <ActivityIndicator color={C.green} style={{ marginTop: insets.top + 60 }} />;
  // Never show an empty form for a note that could not be loaded: saving it would create a second note.
  if ((params.id && !existing) || (params.parent && !parent)) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingHorizontal: 20, backgroundColor: C.journal }]}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} bg={C.card} />
        <ErrorText>{error}</ErrorText>
      </View>
    );
  }
  if (!pet || !session) return null;

  const changed = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setDirty(true);
  };

  const attempt = async (what: () => Promise<void>, message: string) => {
    setError("");
    try {
      await what();
    } catch (e) {
      setError(e instanceof Error ? e.message : message);
    }
  };

  const addPhotos = (assets: ImagePicker.ImagePickerAsset[]) => {
    setPhotos((now) => [...now, ...assets.map((a) => ({ uri: a.uri }))].slice(0, MAX_PHOTOS));
    setDirty(true);
  };

  const full = () => {
    if (photos.length < MAX_PHOTOS) return false;
    setError(`A note holds ${MAX_PHOTOS} photos or videos. Remove one first.`);
    return true;
  };

  const pickPhotos = () =>
    attempt(async () => {
      if (full()) return;
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        orderedSelection: true,
        selectionLimit: MAX_PHOTOS - photos.length,
        quality: 0.6,
        // iPhone photos are often HEIC, which Android phones cannot show.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (!picked.canceled) addPhotos(picked.assets);
    }, "Could not open your photos.");

  const record = () =>
    attempt(async () => {
      if (recording.isRecording) return stopRecording();
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) return setError("The microphone is off. Allow it in your phone settings.");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    }, "Couldn’t record.");

  const open = (which: NonNullable<typeof sheet>) => {
    setError("");
    setDraft(which === "place" ? location : which === "link" ? link : "");
    setSongs(null);
    setSheet(which);
  };

  const pickTime = () => {
    if (Platform.OS !== "android") return open("time");
    // Android asks for the day, then the time.
    DateTimePickerAndroid.open({
      value: when,
      mode: "date",
      maximumDate: new Date(),
      onChange: (e, day) => {
        if (e.type !== "set" || !day) return;
        DateTimePickerAndroid.open({
          value: day,
          mode: "time",
          onChange: (e2, time) => {
            if (e2.type === "set" && time) changed(setAt)(time > new Date() ? new Date() : time);
          },
        });
      },
    });
  };

  const locate = async () => {
    setLooking(true);
    await attempt(async () => {
      const name = await currentPlace();
      if (name === null) setError("Location is off. Allow it in your phone settings, or type the place.");
      else if (name) setDraft(name);
      else setError("Couldn’t find the name of this place.");
    }, "Couldn’t get your location.");
    setLooking(false);
  };

  const search = async () => {
    if (!draft.trim()) return;
    setLooking(true);
    await attempt(async () => setSongs(await searchSongs(draft.trim())), "Couldn’t search for songs.");
    setLooking(false);
  };

  const addLink = () => {
    const typed = draft.trim();
    const url = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) || url.length > 500) return setError("That doesn’t look like a web link.");
    changed(setLink)(url);
    setError("");
    setSheet(null);
  };

  const empty = !photos.length && !title.trim() && !text.trim() && !audio && !song && !link;

  const save = async () => {
    setBusy(true);
    setError("");
    const failed = await saveMoment({
      existing,
      petId: pet.id,
      userId: session.user.id,
      photos,
      title: entry ? "" : title,
      text,
      location,
      audio,
      song,
      link,
      at: at?.toISOString(),
      collectionId: entry ? null : existing ? existing.collection_id : (params.collection ?? null),
      parentId: params.parent,
    });
    setBusy(false);
    if (failed) setError(failed);
    else router.back();
  };

  const leave = () => {
    if (!dirty && !recording.isRecording) return router.back();
    Alert.alert("Discard changes?", "What you wrote here isn’t saved yet.", [
      { text: "Keep writing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          if (recording.isRecording) recorder.stop().catch(() => {});
          router.back();
        },
      },
    ]);
  };

  const tool = (icon: IconName, label: string, onPress: () => void) => (
    <IconButton icon={icon} label={label} onPress={onPress} ink={C.greenText} />
  );

  const today = new Date().toDateString() === when.toDateString();

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: C.journal }}>
      {/* A swipe would close the page without asking. */}
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      <View style={[editor.top, { paddingTop: Platform.OS === "ios" ? 16 : insets.top + 8 }]}>
        <IconButton icon="back" label="Back" onPress={leave} bg={C.card} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ fontSize: 17, fontWeight: "600" }}>thoughts</Text>
          <View style={[styles.row, { gap: 6 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Change the time" onPress={pickTime} hitSlop={8}>
              <Text style={editor.meta}>{today ? timeOf(when.toISOString()) : `${when.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${timeOf(when.toISOString())}`}</Text>
            </Pressable>
            <Text style={styles.muted}>·</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Change the place" onPress={() => open("place")} hitSlop={8} style={{ flexShrink: 1 }}>
              <Text style={editor.meta} numberOfLines={1}>
                {location.toLowerCase() || (finding ? "finding place…" : "add place")}
              </Text>
            </Pressable>
          </View>
        </View>
        <IconButton icon="camera" label="Open the camera" onPress={() => (recording.isRecording ? stopRecording().then(() => setCamera(true)) : setCamera(true))} bg={C.card} />
      </View>

      <View style={editor.card}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {entry ? null : titling ? (
          <TextInput accessibilityLabel="Title" value={title} onChangeText={changed(setTitle)} maxLength={90} autoFocus={!title} placeholder="title" placeholderTextColor={C.muted} style={editor.title} />
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setTitling(true)} style={editor.addTitle}>
            <Icon name="plus" size={16} color={C.greenText} />
            <Text style={{ color: C.greenText }}>add title</Text>
          </Pressable>
        )}
        {photos.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {photos.map((photo, i) => (
              <View key={photo.path ?? photo.uri} style={editor.tile}>
                <Media url={photo.uri} label={`Photo ${i + 1}`} onOpen={() => setViewing(i)} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8} onPress={() => changed(setPhotos)(photos.filter((_, n) => n !== i))} style={editor.remove}>
                  <Icon name="close" size={14} color="#ffffff" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        <Attachments
          song={song}
          link={link}
          onRemove={(what) => (what === "song" ? changed(setSong)(null) : changed(setLink)(""))}
        />
        <TextInput
          accessibilityLabel="Thoughts"
          value={text}
          onChangeText={changed(setText)}
          multiline
          maxLength={4000}
          placeholder="what's on your mind?"
          placeholderTextColor={C.muted}
          style={editor.words}
        />
      </ScrollView>
      {audio ? (
        <View style={editor.voice}>
          <Attachments audio={{ url: audio.uri || null, seconds: audio.seconds }} onRemove={() => changed(setAudio)(null)} />
        </View>
      ) : null}
      </View>

      {error && !sheet ? (
        <View style={{ paddingHorizontal: 20 }}>
          <ErrorText>{error}</ErrorText>
        </View>
      ) : null}
      {recording.isRecording ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 10), backgroundColor: "transparent" }}>
          <RecordingBar millis={recording.durationMillis} metering={recording.metering} onStop={record} />
        </View>
      ) : (
        <View style={[editor.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          {tool("mic", audio ? "Record again" : "Record a voice note", record)}
          {tool("photos", "Add photos", pickPhotos)}
          {tool("music", "Add a song", () => open("music"))}
          {tool("link", "Add a link", () => open("link"))}
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Save" disabled={busy || empty} onPress={save} style={[editor.save, (busy || empty) && { opacity: 0.4 }]}>
            {busy ? <ActivityIndicator color={C.card} /> : <Icon name="check" size={26} color={C.card} />}
          </Pressable>
        </View>
      )}

      {viewing !== null && photos[viewing] ? (
        <Viewer
          urls={photos.map((p) => p.uri)}
          index={viewing}
          onClose={() => setViewing(null)}
          // A cropped photo is a new file: it is uploaded, and the old one removed, when the note is saved.
          onCrop={async (i, uri) => changed(setPhotos)(photos.map((p, n) => (n === i ? { uri } : p)))}
        />
      ) : null}
      {camera ? (
        <CameraSheet
          subtitle={`${timeOf(when.toISOString())}${location ? ` · ${location.toLowerCase()}` : ""}`}
          words={text}
          onWords={changed(setText)}
          room={MAX_PHOTOS - photos.length}
          onCapture={(uri) => {
            setPhotos((now) => [...now, { uri }].slice(0, MAX_PHOTOS));
            setDirty(true);
          }}
          // The picker opens over the camera; closing both at once can hang an iPhone.
          onPickPhotos={() => pickPhotos().then(() => setCamera(false))}
          onRecordVoice={() => {
            setCamera(false);
            record();
          }}
          onClose={() => setCamera(false)}
        />
      ) : null}

      <Modal visible={sheet !== null} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <Pressable accessibilityLabel="Close" onPress={() => setSheet(null)} style={editor.shade}>
          <Pressable style={[editor.dialog, { marginTop: insets.top + 60 }]}>
            {sheet === "time" ? (
              <>
                <DateTimePicker value={when} mode="datetime" display="spinner" maximumDate={new Date()} onChange={(_, picked) => picked && changed(setAt)(picked)} />
                <Button title="Done" onPress={() => setSheet(null)} />
              </>
            ) : null}
            {sheet === "place" ? (
              <>
                <Field label="Place" value={draft} onChangeText={setDraft} maxLength={80} placeholder="Where was this?" />
                <Button title={looking ? "Finding you…" : "Use my location"} secondary disabled={looking} onPress={locate} />
                <Button
                  title={draft.trim() ? "Save place" : "Remove place"}
                  onPress={() => {
                    placeChosen.current = true;
                    changed(setLocation)(draft.trim());
                    setSheet(null);
                  }}
                />
              </>
            ) : null}
            {sheet === "link" ? (
              <>
                <Field label="Link" value={draft} onChangeText={setDraft} autoFocus autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="example.com" onSubmitEditing={addLink} />
                <Button title="Add link" disabled={!draft.trim()} onPress={addLink} />
              </>
            ) : null}
            {sheet === "music" ? (
              <>
                <Field label="Search for a song" value={draft} onChangeText={setDraft} autoFocus placeholder="Title or artist" returnKeyType="search" onSubmitEditing={search} />
                <Button title={looking ? "Searching…" : "Search"} disabled={looking || !draft.trim()} onPress={search} />
                {songs ? (
                  <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled">
                    {songs.length ? null : <Text style={styles.muted}>No songs found.</Text>}
                    {songs.map((s) => (
                      <Pressable
                        key={s.url}
                        accessibilityRole="button"
                        onPress={() => {
                          changed(setSong)(s);
                          setSheet(null);
                        }}
                        style={[styles.row, { gap: 10, paddingVertical: 6 }]}>
                        <Image source={{ uri: s.art }} style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: C.pill }} />
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1}>{s.title}</Text>
                          <Text numberOfLines={1} style={[styles.muted, { fontSize: 12 }]}>
                            {s.artist}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
              </>
            ) : null}
            <ErrorText>{error}</ErrorText>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const editor = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  meta: { fontSize: 13, color: C.muted, textDecorationLine: "underline" },
  card: { flex: 1, marginHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: C.inputLine, backgroundColor: C.journal, overflow: "hidden" },
  voice: { padding: 8, borderTopWidth: 1, borderTopColor: C.inputLine },
  addTitle: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: C.inputLine },
  title: { fontSize: 20, fontWeight: "600", fontFamily: "DMSans_600SemiBold", color: C.ink, padding: 0 },
  tile: { width: 104, aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden", backgroundColor: C.pill },
  remove: { position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.6)" },
  words: { flex: 1, minHeight: 120, textAlignVertical: "top", padding: 0, fontFamily: "SpaceMono", fontSize: 14, lineHeight: 22, color: C.ink },
  bar: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingTop: 10 },
  save: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: C.green },
  shade: { flex: 1, backgroundColor: "rgba(36, 55, 47, 0.3)" },
  dialog: { marginHorizontal: 20, borderRadius: 24, padding: 18, backgroundColor: C.card, ...SHADOW.raised },
}));
