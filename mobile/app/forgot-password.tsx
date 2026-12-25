import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { Text } from "@/components/Themed";
import { AuthButton, AuthField, AuthLayout } from "@/src/features/auth/AuthLayout";
import { resetPassword, sendResetCode } from "@/src/features/auth/email";
import { emailProblem, passwordProblem } from "@/src/features/auth/validate";
import { ErrorText } from "@/src/ui";
import { useTheme } from "@/src/theme";

/** Two steps on one page: ask for a code by email, then type it with the new password. */
export default function ForgotPassword() {
  useTheme();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (what: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await what();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };

  const send = () => {
    const problem = emailProblem(email);
    if (problem) return setError(problem);
    run(async () => {
      const failed = await sendResetCode(email);
      if (failed) setError(failed);
      else setSent(true);
    });
  };

  const save = () => {
    // Check the password first: a code can only be used once.
    const problem = (/^\d{6,10}$/.test(code.trim()) ? null : "Enter the code from the email.") ?? passwordProblem(password, again);
    if (problem) return setError(problem);
    run(async () => {
      const result = await resetPassword(email, code, password);
      if (!result.signedIn) setError(result.error ?? "");
      // Signed in by now, so this screen is gone: an alert still shows.
      else if (result.error) Alert.alert("Password not changed", `${result.error} You are signed in; ask for a new code next time.`);
      else Alert.alert("Password changed", "Use your new password next time you sign in.");
    });
  };

  return (
    <AuthLayout title="Reset your password" heading={sent ? "Choose a new password" : "Forgot password"} question="Remembered it?" bottom={{ label: "Sign in", onPress: () => router.replace("/sign-in") }}>
      {sent ? (
        <>
          <Text style={{ marginBottom: 14, lineHeight: 22 }}>If {email.trim()} has an account, a code is on its way to it.</Text>
          <AuthField label="Code from the email" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={10} />
          <AuthField label="New password" value={password} onChangeText={setPassword} secret autoComplete="new-password" />
          <AuthField label="Confirm new password" value={again} onChangeText={setAgain} secret autoComplete="new-password" onSubmitEditing={save} />
          <ErrorText>{error}</ErrorText>
          <AuthButton title="Save new password" busy={busy} onPress={save} />
        </>
      ) : (
        <>
          <Text style={{ marginBottom: 14, lineHeight: 22 }}>Enter your email and we’ll send you a code.</Text>
          <AuthField label="Enter your email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" onSubmitEditing={send} />
          <ErrorText>{error}</ErrorText>
          <AuthButton title="Send code" busy={busy} onPress={send} />
        </>
      )}
    </AuthLayout>
  );
}
