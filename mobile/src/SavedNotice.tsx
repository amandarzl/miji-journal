import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { C } from "@/src/theme";

/** Shown for 3 seconds, counted from when this screen is back in view. Then its opacity drops to 0, and after that its space closes so the page below glides up. */
export function SavedNotice({ message, onDone }: { message: string; onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [space] = useState(() => new Animated.Value(1)); // 1 = full height, 0 = closed
  const [height, setHeight] = useState<number | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useFocusEffect(
    useCallback(() => {
      opacity.setValue(1);
      space.setValue(1);
      const easing = Easing.inOut(Easing.ease);
      // Height cannot be animated by the native driver, and one view cannot mix both kinds.
      const hide = Animated.sequence([
        Animated.timing(opacity, { toValue: 0, delay: 3000, duration: 1000, easing, useNativeDriver: false }),
        Animated.timing(space, { toValue: 0, duration: 300, easing, useNativeDriver: false }),
      ]);
      hide.start(({ finished }) => {
        if (finished) done.current();
      });
      return () => hide.stop();
    }, [opacity, space]),
  );

  return (
    <Animated.View style={{ overflow: "hidden", opacity, height: height === null ? undefined : Animated.multiply(space, height) }}>
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={{ paddingTop: 14 }}>
        <View accessibilityRole="alert" style={look.notice}>
          <Text style={{ fontWeight: "600", color: C.greenText }}>{message}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const look = StyleSheet.create({
  notice: { padding: 12, borderRadius: 12, backgroundColor: C.pill },
});
