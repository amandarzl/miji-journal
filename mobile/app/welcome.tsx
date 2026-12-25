import { router } from "expo-router";
import { Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { AuthButton } from "@/src/features/auth/AuthLayout";
import { LegalLinks } from "@/src/features/auth/LegalLinks";
import { C, SHADOW, isDark, themed, useTheme } from "@/src/theme";
import { styles } from "@/src/ui";

/** The first page when signed out. */
export default function Welcome() {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[page.page, { paddingTop: insets.top }]}>
      {/* The logo takes whatever height is left, so the button always fits on small phones. */}
      <View style={page.logoArea}>
        <Image source={require("../assets/images/splash-icon.png")} accessibilityLabel="MiJi Journal" resizeMode="contain" style={[page.logo, isDark && page.logoDark]} />
      </View>

      <View style={[page.card, { marginBottom: insets.bottom + 16 }]}>
        <Text accessibilityRole="header" style={page.title}>
          Welcome To{"\n"}
          <Text style={[page.title, { color: C.green }]}>MiJi</Text>
        </Text>
        <Text style={[styles.muted, { textAlign: "center", lineHeight: 22, marginBottom: 16 }]}>Log walks, meals, and vet appointments with calm daily reminders.</Text>
        <AuthButton title="Get Started" onPress={() => router.push("/sign-in")} />
        <LegalLinks lead="By continuing" />
      </View>
    </View>
  );
}

const page = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: isDark ? C.screen : "#faf5eb" }, // light: the same as the splash screen and the logo's own background
  logoArea: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  logo: { width: "100%", height: "100%", maxWidth: 460, maxHeight: 460 },
  // The logo is drawn on cream, so on a dark page it sits on a cream tile.
  logoDark: { width: 240, height: 240, borderRadius: 48 },
  card: { marginHorizontal: 16, padding: 22, borderRadius: 28, backgroundColor: C.card, ...SHADOW.raised },
  title: { fontSize: 27, fontWeight: "600", letterSpacing: -0.8, textAlign: "center", marginBottom: 8 },
}));
