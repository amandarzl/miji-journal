// What a note can carry besides words and photos: a voice note, a song and a link.
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Alert, Image, Linking, Pressable, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { Icon, type IconName } from "@/src/Icon";
import type { Song } from "@/src/features/moments/api";
import { C, themed } from "@/src/theme";
import { IconButton, styles } from "@/src/ui";

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert("Couldn’t open this link"));

function usePlayer(url: string) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const press = async () => {
    if (status.playing) return player.pause();
    if (status.didJustFinish || (status.duration && status.currentTime >= status.duration)) await player.seekTo(0);
    player.play();
  };
  return { status, press };
}

function PlayButton({ url, label }: { url: string; label: string }) {
  const { status, press } = usePlayer(url);
  return <IconButton icon={status.playing ? "pause" : "play"} label={`${status.playing ? "Pause" : "Play"} ${label}`} onPress={press} bg={C.card} />;
}

const BARS = 24;

/** Bar heights for the look of a sound wave. The recording's loudness isn't stored, so they come from its length. */
const wave = (seconds: number) => Array.from({ length: BARS }, (_, i) => 6 + Math.round(Math.abs(Math.sin((i + 1) * 12.9898 + Math.round(seconds))) * 22));

/** A voice note to listen to: play, the wave (it fills as it plays) and how long it is. */
function Voice({ url, seconds, onRemove }: { url: string; seconds: number; onRemove?: () => void }) {
  const { status, press } = usePlayer(url);
  const played = status.duration ? status.currentTime / status.duration : 0;
  return (
    <View style={voice.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${status.playing ? "Pause" : "Play"} voice note`} onPress={press} style={voice.play}>
        <Icon name={status.playing ? "pause" : "play"} size={22} color={C.card} />
      </Pressable>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={voice.wave}>
        {wave(seconds).map((height, i) => (
          <View key={i} style={[voice.bar, { height }, i / BARS < played && { backgroundColor: C.green }]} />
        ))}
      </View>
      <Text style={[styles.muted, { fontSize: 13 }]}>{clock(seconds)}</Text>
      {onRemove ? <IconButton icon="close" label="Remove voice note" onPress={onRemove} /> : null}
    </View>
  );
}

function Chip({ icon, title, detail, onPress, onRemove, children }: { icon?: IconName; title: string; detail?: string; onPress?: () => void; onRemove?: () => void; children?: React.ReactNode }) {
  return (
    <View style={chip.box}>
      {children ?? (icon ? <Icon name={icon} color={C.greenText} /> : null)}
      <Pressable disabled={!onPress} accessibilityRole={onPress ? "link" : undefined} onPress={onPress} style={{ flex: 1, minHeight: 36, justifyContent: "center" }}>
        <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "600" }}>
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={[styles.muted, { fontSize: 12 }]}>
            {detail}
          </Text>
        ) : null}
      </Pressable>
      {onRemove ? <IconButton icon="close" label={`Remove ${title}`} onPress={onRemove} /> : null}
    </View>
  );
}

type Props = {
  audio?: { url: string | null; seconds: number } | null;
  song?: Song | null;
  link?: string | null;
  /** Given while editing: each attachment gets an X. */
  onRemove?: (what: "audio" | "song" | "link") => void;
};

export function Attachments({ audio, song, link, onRemove }: Props) {
  if (!audio && !song && !link) return null;
  const remove = (what: "audio" | "song" | "link") => (onRemove ? () => onRemove(what) : undefined);
  return (
    <View style={{ gap: 8 }}>
      {audio ? (
        audio.url ? (
          <Voice url={audio.url} seconds={audio.seconds} onRemove={remove("audio")} />
        ) : (
          <Chip icon="mic" title="Voice note" detail={clock(audio.seconds)} onRemove={remove("audio")} />
        )
      ) : null}
      {song ? (
        // Apple's previews have to come with a link to the song in its store.
        <Chip title={song.title} detail={`${song.artist} · Apple Music`} onPress={() => open(song.url)} onRemove={remove("song")}>
          {song.art ? <Image source={{ uri: song.art }} style={{ width: 36, height: 36, borderRadius: 8 }} /> : <Icon name="music" color={C.greenText} />}
          {song.preview ? <PlayButton url={song.preview} label={`preview of ${song.title}`} /> : null}
        </Chip>
      ) : null}
      {link ? <Chip icon="link" title={link.replace(/^https?:\/\/(www\.)?/i, "")} onPress={() => open(link)} onRemove={remove("link")} /> : null}
    </View>
  );
}

const chip = themed(() => StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 16, backgroundColor: C.selected },
}));

const voice = themed(() => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, backgroundColor: "transparent" },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: C.green },
  // The bars share the space, so they fit a narrow note too.
  wave: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2, height: 32, maxWidth: 166, backgroundColor: "transparent" },
  bar: { flex: 1, maxWidth: 5, borderRadius: 3, backgroundColor: C.inputLine },
}));
