import React, { useState } from "react";
import { StyleSheet, Text, View, TouchableOpacity, Alert, ActivityIndicator } from "react-native";

import { signInWithGoogle } from "../src/features/auth/google";

export default function LoginScreen() {
  const [busy, setBusy] = useState(false);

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
    <View style={styles.container}>
      <Text style={styles.title}>🐾 MiJi Journal</Text>
      <Text style={styles.subtitle}>Pet Care Tracking & Veterinary CRM</Text>

      <TouchableOpacity
        style={[styles.button, busy && { opacity: 0.6 }]}
        onPress={handleGoogleLogin}
        disabled={busy}
        accessibilityRole="button">
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Sign in with Google</Text>}
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#F9FAFB",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#4B5563",
    marginBottom: 32,
  },
  button: {
    backgroundColor: "#4F46E5",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
