// A note's photo or video in its small tile. Videos show their first frame; a tap opens either one full screen.
import { useVideoPlayer, VideoView } from "expo-video";
import { Image, Pressable, StyleSheet } from "react-native";

import { View } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { isVideo } from "@/src/features/moments/api";
import { themed } from "@/src/theme";

function Frame({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  // textureView keeps the frame inside the tile's round corners on Android.
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" pointerEvents="none" />;
}

export function Media({ url, label, onOpen, onLongPress }: { url: string; label: string; onOpen: () => void; onLongPress?: () => void }) {
  const video = isVideo(url);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${video ? "Play video" : "View photo"}, ${label}`} onPress={onOpen} onLongPress={onLongPress} style={media.tile}>
      {video ? (
        <>
          <Frame url={url} />
          <View style={media.badge}>
            <Icon name="play" size={18} color="#ffffff" />
          </View>
        </>
      ) : (
        <Image source={{ uri: url }} style={StyleSheet.absoluteFill} />
      )}
    </Pressable>
  );
}

const media = themed(() => StyleSheet.create({
  tile: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.55)" },
}));
