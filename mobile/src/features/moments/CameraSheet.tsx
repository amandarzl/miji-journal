// The camera inside the note editor: tap the round button for a photo, hold it for a video.
import { CameraView, useCameraPermissions, useMicrophonePermissions, type CameraType } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { clock } from "@/src/features/moments/Attachments";
import { C, SHADOW, themed } from "@/src/theme";
import { Button, ErrorText, IconButton, styles } from "@/src/ui";

export const MAX_VIDEO = 15; // seconds

type Props = {
  /** Under the title: the note's time and place. */
  subtitle: string;
  words: string;
  onWords: (value: string) => void;
  /** How many more photos or videos the note can hold. */
  room: number;
  onCapture: (uri: string) => void;
  onPickPhotos: () => void;
  onRecordVoice: () => void;
  onClose: () => void;
};

export function CameraSheet({ subtitle, words, onWords, room, onCapture, onPickPhotos, onRecordVoice, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [allowed, askCamera] = useCameraPermissions();
  const [microphone, askMicrophone] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [mode, setMode] = useState<"picture" | "video">("picture");
  const [filming, setFilming] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const held = useRef(false); // the finger is still on the button
  const starting = useRef(false);

  useEffect(() => {
    if (allowed && !allowed.granted && allowed.canAskAgain) askCamera();
  }, [allowed, askCamera]);

  useEffect(() => {
    if (!filming) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [filming]);

  const film = async () => {
    if (starting.current) return;
    if (!held.current) return setMode("picture");
    starting.current = true;
    setSeconds(0);
    setFilming(true);
    try {
      // H.264, so a video made on an iPhone also plays on Android.
      const video = await camera.current?.recordAsync({ maxDuration: MAX_VIDEO, ...(Platform.OS === "ios" ? { codec: "avc1" as const } : {}) });
      if (video?.uri) onCapture(video.uri);
    } catch {
      setError("Hold a little longer to record a video.");
    }
    starting.current = false;
    held.current = false;
    setFilming(false);
    setMode("picture");
  };

  // The camera has to switch to video first. Not every phone says when it is ready, so also start after a moment.
  useEffect(() => {
    if (mode !== "video") return;
    const timer = setTimeout(film, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const snap = async () => {
    if (mode !== "picture") return;
    setError("");
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.6 });
      if (photo?.uri) onCapture(photo.uri);
    } catch {
      setError("Couldn’t take the photo. Try again.");
    }
  };

  const hold = async () => {
    setError("");
    // Asking for the microphone interrupts the press, so the video starts on the next hold.
    if (!microphone?.granted) {
      const answer = await askMicrophone();
      return setError(answer.granted ? "Now hold the button to record." : "The microphone is off. Allow it in your phone settings.");
    }
    held.current = true;
    setMode("video");
  };

  const release = () => {
    held.current = false;
    if (starting.current) camera.current?.stopRecording();
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: C.journal }}>
        <View style={[cam.top, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="back" label="Back" onPress={onClose} bg={C.card} />
          <View style={{ flex: 1, alignItems: "center", backgroundColor: "transparent" }}>
            <Text style={{ fontSize: 17, fontWeight: "600" }}>thoughts</Text>
            <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <IconButton icon="collapse" label="Close camera" onPress={onClose} bg={C.card} />
        </View>

        <View style={cam.preview}>
          {allowed?.granted ? (
            <>
              <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mode={mode} mute={!microphone?.granted} videoQuality="720p" videoBitrate={2_500_000} onCameraReady={() => mode === "video" && film()} />
              {filming ? (
                <View style={cam.timer}>
                  <Text style={{ color: "#ffffff", fontWeight: "600" }}>
                    {clock(seconds)} / {clock(MAX_VIDEO)}
                  </Text>
                </View>
              ) : (
                <View style={cam.tools}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Add photos from your phone" onPress={onPickPhotos} style={cam.tool}>
                    <Icon name="photos" color="#ffffff" />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Switch camera" onPress={() => setFacing(facing === "back" ? "front" : "back")} style={cam.tool}>
                    <Icon name="flip" color="#ffffff" />
                  </Pressable>
                </View>
              )}
            </>
          ) : (
            <View style={cam.off}>
              <Text style={{ textAlign: "center" }}>MiJi needs the camera to take photos and videos.</Text>
              {allowed?.canAskAgain === false ? <Text style={[styles.muted, { textAlign: "center" }]}>Allow it in your phone settings.</Text> : <Button title="Allow camera" onPress={() => askCamera()} />}
            </View>
          )}
        </View>

        <TextInput accessibilityLabel="Thoughts" value={words} onChangeText={onWords} multiline maxLength={4000} placeholder="what’s here right now?" placeholderTextColor={C.muted} style={cam.words} />

        <View style={{ paddingHorizontal: 24, backgroundColor: "transparent" }}>
          <ErrorText>{error}</ErrorText>
          <Text style={[styles.muted, { fontSize: 12, textAlign: "center" }]}>{room > 0 ? "Tap for a photo · hold for a video" : "This note is full"}</Text>
        </View>

        <View style={[cam.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <IconButton icon="mic" label="Record a voice note" onPress={onRecordVoice} bg={C.card} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take a photo, hold to record a video"
            disabled={!allowed?.granted || room <= 0}
            onPress={snap}
            onLongPress={hold}
            delayLongPress={300}
            onPressOut={release}
            style={[cam.shutter, filming && { borderColor: C.danger }, (!allowed?.granted || room <= 0) && { opacity: 0.4 }]}>
            <View style={[cam.dot, filming && { backgroundColor: C.danger, width: 30, height: 30, borderRadius: 8 }]} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={onClose} style={cam.done}>
            <Icon name="check" size={24} color={C.card} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const cam = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: "transparent" },
  preview: { flex: 1, marginHorizontal: 14, borderRadius: 24, overflow: "hidden", backgroundColor: C.pill },
  off: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: "transparent" },
  tools: { position: "absolute", right: 12, bottom: 12, flexDirection: "row", gap: 4, padding: 4, borderRadius: 24, backgroundColor: "rgba(0, 0, 0, 0.45)" },
  tool: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
  timer: { position: "absolute", alignSelf: "center", bottom: 16, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: "rgba(0, 0, 0, 0.55)" },
  words: { height: 110, margin: 14, marginBottom: 4, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: C.inputLine, textAlignVertical: "top", fontFamily: "SpaceMono", fontSize: 14, color: C.ink },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 28, paddingTop: 8, backgroundColor: "transparent" },
  shutter: { width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: C.green, alignItems: "center", justifyContent: "center" },
  dot: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#ffffff", ...SHADOW.soft },
  done: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: C.green },
}));
