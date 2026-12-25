// A note's photos and videos full screen: swipe between them, and crop a photo when it can be changed.
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useVideoPlayer, VideoView } from "expo-video";
import { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import { isVideo } from "@/src/features/moments/api";
import { dragBox, type Box, type Part } from "@/src/features/moments/crop";
import { themed } from "@/src/theme";

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={{ flex: 1 }} contentFit="contain" />;
}

function Round({ icon, label, onPress, caption }: { icon: IconName; label: string; onPress: () => void; caption?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ alignItems: "center", gap: 6 }}>
      <View style={full.round}>
        <Icon name={icon} size={24} color="#ffffff" />
      </View>
      {caption ? <Text style={full.caption}>{caption}</Text> : null}
    </Pressable>
  );
}

/** The photo with a frame to drag: its corners resize it, its middle moves it. */
function Cropper({ url, onDone, onCancel }: { url: string; onDone: (uri: string) => Promise<void>; onCancel: () => void }) {
  const insets = useSafeAreaInsets();
  const [source, setSource] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null); // in parts (0 to 1) of the photo
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState<{ x: number; y: number; box: Box } | null>(null); // where a drag began
  const loading = useRef(false);

  // Cropping needs the file on the phone, and its size after the camera's rotation is applied.
  const load = async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const uri = /^https?:/i.test(url) ? (await File.downloadFileAsync(url, new File(Paths.cache, `crop-${Date.now()}.jpg`))).uri : url;
      const image = await ImageManipulator.manipulate(uri).renderAsync();
      setSource({ uri, width: image.width, height: image.height });
      setBox({ x: 0, y: 0, width: 1, height: 1 });
    } catch {
      Alert.alert("Couldn’t open this photo for cropping");
      onCancel();
    }
  };

  const scale = source && area ? Math.min(area.width / source.width, area.height / source.height) : 0;
  const shown = source ? { width: source.width * scale, height: source.height * scale } : null;

  const drag = (part: Part) => ({
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      if (box) setStart({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, box });
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const from = start;
      if (!from || !shown?.width) return;
      setBox(dragBox(from.box, part, (e.nativeEvent.pageX - from.x) / shown.width, (e.nativeEvent.pageY - from.y) / shown.height));
    },
  });

  const crop = async () => {
    if (!source || !box || busy) return;
    setBusy(true);
    try {
      const rect = {
        originX: Math.round(box.x * source.width),
        originY: Math.round(box.y * source.height),
        width: Math.floor(box.width * source.width),
        height: Math.floor(box.height * source.height),
      };
      const image = await ImageManipulator.manipulate(source.uri).crop(rect).renderAsync();
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      await onDone(saved.uri);
    } catch (e) {
      Alert.alert("Couldn’t crop this photo", e instanceof Error ? e.message : undefined);
      setBusy(false);
    }
  };

  return (
    <View style={[full.screen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]} onLayout={load}>
      <View
        style={full.area}
        onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {source && shown && box ? (
          <View style={[shown, { backgroundColor: "transparent" }]}>
            <Image source={{ uri: source.uri }} style={shown} />
            <View {...drag("move")} style={[full.frame, { left: box.x * shown.width, top: box.y * shown.height, width: box.width * shown.width, height: box.height * shown.height }]} />
            {(["topLeft", "topRight", "bottomLeft", "bottomRight"] as const).map((corner) => (
              <View
                key={corner}
                {...drag(corner)}
                style={[full.grip, { left: (box.x + (corner.endsWith("Right") ? box.width : 0)) * shown.width - 22, top: (box.y + (corner.startsWith("bottom") ? box.height : 0)) * shown.height - 22 }]}>
                <View style={full.dot} />
              </View>
            ))}
          </View>
        ) : (
          <ActivityIndicator color="#ffffff" />
        )}
      </View>
      <View style={full.actions}>
        <Round icon="close" label="Cancel cropping" caption="cancel" onPress={onCancel} />
        {busy ? <ActivityIndicator color="#ffffff" /> : <Round icon="check" label="Save the crop" caption="done" onPress={crop} />}
      </View>
    </View>
  );
}

type Props = {
  urls: string[];
  index: number;
  onClose: () => void;
  /** Given when the photos can be changed. `uri` is the cropped file on this phone. */
  onCrop?: (index: number, uri: string) => Promise<void>;
};

export function Viewer({ urls, index, onClose, onCrop }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [at, setAt] = useState(index);
  const [cropping, setCropping] = useState(false);
  const url = urls[at];

  return (
    <Modal visible animationType="fade" onRequestClose={cropping ? () => setCropping(false) : onClose}>
      {cropping && onCrop ? (
        <Cropper
          url={url}
          onCancel={() => setCropping(false)}
          onDone={async (uri) => {
            await onCrop(at, uri);
            setCropping(false);
          }}
        />
      ) : (
        <View style={full.screen}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: at * width, y: 0 }}
            onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / width))}>
            {urls.map((u, i) => (
              <View key={u} style={{ width, height, backgroundColor: "transparent" }}>
                {!isVideo(u) ? (
                  <Image source={{ uri: u }} accessibilityLabel={`Photo ${i + 1} of ${urls.length}`} resizeMode="contain" style={{ flex: 1 }} />
                ) : i === at ? (
                  <Video url={u} />
                ) : null}
              </View>
            ))}
          </ScrollView>
          <View pointerEvents="none" style={[full.counter, { top: insets.top + 20 }]}>
            <Text style={{ color: "#ffffff" }}>
              {at + 1} / {urls.length}
            </Text>
          </View>
          <View style={[full.close, { top: insets.top + 8 }]}>
            <Round icon="close" label="Close" onPress={onClose} />
          </View>
          {onCrop && !isVideo(url) ? (
            <View style={[full.bottom, { bottom: insets.bottom + 16 }]}>
              <Round icon="crop" label="Crop photo" caption="crop" onPress={() => setCropping(true)} />
            </View>
          ) : null}
        </View>
      )}
    </Modal>
  );
}

const full = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  area: { flex: 1, marginHorizontal: 24, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  frame: { position: "absolute", borderWidth: 2, borderColor: "#ffffff" },
  grip: { position: "absolute", width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  dot: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#ffffff" },
  actions: { flexDirection: "row", justifyContent: "center", gap: 64, paddingTop: 20, backgroundColor: "transparent" },
  counter: { position: "absolute", alignSelf: "center", paddingHorizontal: 16, paddingVertical: 6, borderRadius: 18, backgroundColor: "rgba(40, 40, 40, 0.7)" },
  close: { position: "absolute", right: 16, backgroundColor: "transparent" },
  bottom: { position: "absolute", alignSelf: "center", backgroundColor: "transparent" },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(40, 40, 40, 0.7)" },
  caption: { color: "#ffffff", fontSize: 13 },
}));
