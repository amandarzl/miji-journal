import { useEffect, useState } from "react";
import { Animated, Image, StyleSheet } from "react-native";

/** The MiJi splash picture, shown on top of the app for a moment at start-up (also in Expo Go, which has its own splash). */
export function IntroSplash({ holdMs = 1200 }: { holdMs?: number }) {
  const [visible, setVisible] = useState(true);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => setVisible(false));
    }, holdMs);
    return () => clearTimeout(t);
  }, [holdMs, opacity]);

  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="auto"
      style={[StyleSheet.absoluteFill, { opacity, backgroundColor: "#faf5eb", alignItems: "center", justifyContent: "center" }]}>
      {/* Same as the real splash screen: a centred logo on a flat colour, so it fits every phone. */}
      <Image source={require("../assets/images/splash-icon.png")} resizeMode="contain" style={{ width: 300, height: 300 }} />
    </Animated.View>
  );
}
