import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";

import { Text } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { C, SHADOW, themed } from "@/src/theme";

/**
 * A small message that floats at the bottom of a page, fades away after a few seconds, takes no space and never blocks a tap.
 * Put it outside the ScrollView. The time is counted from when the page is in view.
 */
export function Toast({ message, onDone, bottom = 16 }: { message: string; onDone: () => void; bottom?: number }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useFocusEffect(
    useCallback(() => {
      if (!message) return;
      opacity.setValue(1);
      const hide = Animated.timing(opacity, { toValue: 0, delay: 2500, duration: 500, useNativeDriver: false });
      hide.start(({ finished }) => {
        if (finished) done.current();
      });
      return () => hide.stop();
    }, [message, opacity]),
  );

  if (!message) return null;
  return (
    <Animated.View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[look.toast, { bottom, opacity }]}>
      <Icon name="done" size={18} color="#fff" />
      <Text style={{ flexShrink: 1, fontWeight: "600", color: "#fff" }}>{message}</Text>
    </Animated.View>
  );
}

let waiting: { message: string; at: number } | null = null;

/** Call just before closing a sheet, so the page underneath can say what was saved. */
export function announceSaved(message: string) {
  waiting = { message, at: Date.now() };
}

/** The toast for a page that sheets close onto. */
export function SavedToast({ bottom }: { bottom?: number }) {
  const [message, setMessage] = useState("");

  useFocusEffect(
    useCallback(() => {
      // Something saved a while ago, from another tab, is old news.
      const fresh = waiting && Date.now() - waiting.at < 5000 ? waiting.message : "";
      waiting = null;
      if (fresh) setMessage(fresh);
      return () => setMessage("");
    }, []),
  );

  return <Toast message={message} onDone={() => setMessage("")} bottom={bottom} />;
}

const look = themed(() => StyleSheet.create({
  toast: { position: "absolute", maxWidth: "90%", alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24, backgroundColor: C.green, pointerEvents: "none", ...SHADOW.raised },
}));
