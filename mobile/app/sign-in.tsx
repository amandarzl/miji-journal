import { router } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";

import { Text, View } from "@/components/Themed";
import { AuthButton, AuthField, AuthLayout } from "@/src/features/auth/AuthLayout";
import { signInWithEmail } from "@/src/features/auth/email";
import { signInWithGoogle } from "@/src/features/auth/google";
import { emailProblem } from "@/src/features/auth/validate";
import { C, useTheme } from "@/src/theme";
import { ErrorText, styles } from "@/src/ui";

export default function SignIn() {
  useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);

  const run = async (how: "email" | "google", sign: () => Promise<string | null>) => {
    setError("");
    setBusy(how);
    try {
      setError((await sign()) ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t sign you in.");
    }
    setBusy(null);
  };

  const submit = () => {
    const problem = emailProblem(email) ?? (password ? null : "Enter your password.");
    if (problem) return setError(problem);
    run("email", () => signInWithEmail(email, password));
  };

  const signUp = () => router.replace("/sign-up");

  return (
    <AuthLayout title="Sign in to Continue" heading="Sign in" top={{ label: "Sign up", onPress: signUp }} question="Don’t have an account?" bottom={{ label: "Sign up", onPress: signUp }}>
      <AuthField label="Enter your email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <AuthField label="Enter your password" value={password} onChangeText={setPassword} secret autoComplete="current-password" onSubmitEditing={submit} />
      <Pressable accessibilityRole="button" onPress={() => router.push("/forgot-password")} hitSlop={8} style={{ alignSelf: "flex-end", marginBottom: 8 }}>
        <Text style={{ color: C.greenText, fontWeight: "600", fontSize: 13 }}>Forgot password?</Text>
      </Pressable>
      <ErrorText>{error}</ErrorText>
      <AuthButton title="Sign in" busy={busy === "email"} onPress={submit} />
      <View style={[styles.row, { marginVertical: 14, backgroundColor: "transparent" }]}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        <Text style={[styles.muted, { fontSize: 12 }]}>or continue with</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      </View>
      <AuthButton title="Continue with Google" mark="G" secondary busy={busy === "google"} onPress={() => run("google", signInWithGoogle)} />
    </AuthLayout>
  );
}
