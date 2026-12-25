import { router } from "expo-router";
import { useState } from "react";

import { Text } from "@/components/Themed";
import { AuthButton, AuthField, AuthLayout } from "@/src/features/auth/AuthLayout";
import { signUpWithEmail } from "@/src/features/auth/email";
import { LegalLinks } from "@/src/features/auth/LegalLinks";
import { emailProblem, passwordProblem } from "@/src/features/auth/validate";
import { ErrorText } from "@/src/ui";
import { useTheme } from "@/src/theme";

export default function SignUp() {
  useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false); // waiting for the person to confirm their email

  const submit = async () => {
    const problem = (name.trim() ? null : "Enter your name.") ?? emailProblem(email) ?? passwordProblem(password, again);
    if (problem) return setError(problem);
    setError("");
    setBusy(true);
    try {
      const result = await signUpWithEmail(name, email, password);
      if (result.error) setError(result.error);
      else if (result.confirm) setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t create your account.");
    }
    setBusy(false);
  };

  const signIn = () => router.replace("/sign-in");

  return (
    <AuthLayout title="Create your account" heading={sent ? "Check your email" : "Register"} top={{ label: "Sign in", onPress: signIn }} question="Already have an account?" bottom={{ label: "Sign in", onPress: signIn }}>
      {sent ? (
        <>
          <Text style={{ marginBottom: 16, lineHeight: 22 }}>
            We sent a link to {email.trim()}. Tap it to confirm your email, then sign in here. If you already have an account with this email, just sign in.
          </Text>
          <AuthButton title="Go to sign in" onPress={signIn} />
        </>
      ) : (
        <>
          <AuthField label="Full Name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" maxLength={60} />
          <AuthField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
          <AuthField label="Password" value={password} onChangeText={setPassword} secret autoComplete="new-password" />
          <AuthField label="Confirm Password" value={again} onChangeText={setAgain} secret autoComplete="new-password" onSubmitEditing={submit} />
          <ErrorText>{error}</ErrorText>
          <AuthButton title="Register" busy={busy} onPress={submit} />
          <LegalLinks lead="By registering" />
        </>
      )}
    </AuthLayout>
  );
}
