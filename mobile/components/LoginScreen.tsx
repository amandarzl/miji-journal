import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { C, SHADOW } from "@/src/theme";
import { styles } from "@/src/ui";

import { signInWithGoogle } from "../src/features/auth/google";

export default function LoginScreen() {
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      const error = await signInWithGoogle();
      if (error) Alert.alert("Login Error", error);
    } catch (err) {
      Alert.alert("Login Error", err instanceof Error ? err.message : "Failed to sign in with Google");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[login.page, { paddingTop: insets.top }]}>
      {/* The logo takes whatever height is left, so the button always fits on small phones. */}
      <View style={login.logoArea}>
        <Image source={require("../assets/images/splash-icon.png")} accessibilityLabel="MiJi Journal" resizeMode="contain" style={login.logo} />
      </View>

      <View style={[login.panel, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={[styles.h1, { textAlign: "center" }]}>Welcome to MiJi</Text>
        <Text style={[styles.muted, { textAlign: "center", marginBottom: 24 }]}>Pet Care Tracking & Veterinary CRM</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign in with Google"
          accessibilityState={{ disabled: busy, busy }}
          disabled={busy}
          onPress={handleGoogleLogin}
          style={({ pressed }) => [styles.button, { minHeight: 52, borderRadius: 26 }, (busy || pressed) && { opacity: 0.7 }]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={[styles.buttonText, { fontSize: 16 }]}>Sign in with Google</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const login = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#faf5eb" }, // same as the splash screen and the logo's own background
  logoArea: { flex: 1, alignItems: "center", justifyContent: "center" },
  logo: { width: "100%", height: "100%", maxWidth: 460, maxHeight: 460 },
  panel: { paddingHorizontal: 24, paddingTop: 32, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: C.card, ...SHADOW.raised },
});
