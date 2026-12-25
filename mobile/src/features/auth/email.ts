// Email and password accounts, through Supabase. Each function returns an error message, or null on success;
// the AuthProvider picks up a new session by itself.
import * as AuthSession from "expo-auth-session";

import { supabase } from "@/src/lib/supabase";

const clean = (email: string) => email.trim().toLowerCase();

export async function signInWithEmail(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: clean(email), password });
  if (!error) return null;
  if (error.code === "email_not_confirmed") return "Confirm your email first: tap the link we sent you.";
  if (error.code === "invalid_credentials") return "That email or password isn’t right.";
  return error.message;
}

/** `confirm` is true when the person has to tap the link in their email before signing in. */
export async function signUpWithEmail(name: string, email: string, password: string): Promise<{ error: string | null; confirm: boolean }> {
  // The link in the email comes back to the app, at the same address Google sign-in uses.
  const emailRedirectTo = AuthSession.makeRedirectUri({ path: "auth-callback" });
  const { data, error } = await supabase.auth.signUp({ email: clean(email), password, options: { data: { full_name: name.trim() }, emailRedirectTo } });
  return { error: error?.message ?? null, confirm: !error && !data.session };
}

/** Email a code for choosing a new password. */
export async function sendResetCode(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(clean(email));
  return error?.message ?? null;
}

/**
 * Check the emailed code, then save the new password. The code signs the person in, which closes the screen that asked,
 * so both steps happen here in one go.
 */
export async function resetPassword(email: string, code: string, password: string): Promise<{ signedIn: boolean; error: string | null }> {
  const checked = await supabase.auth.verifyOtp({ email: clean(email), token: code.trim(), type: "recovery" });
  if (checked.error) return { signedIn: false, error: "That code is wrong or has expired." };
  const { error } = await supabase.auth.updateUser({ password });
  return { signedIn: true, error: error?.message ?? null };
}
