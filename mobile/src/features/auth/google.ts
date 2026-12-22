import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

import { supabase } from "@/src/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

/**
 * Sign in with Google through Supabase. Returns an error message, or null on success
 * (the AuthProvider picks the new session up from onAuthStateChange).
 *
 * The redirect URL printed in dev must be listed under Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export async function signInWithGoogle(): Promise<string | null> {
  const redirectTo = AuthSession.makeRedirectUri({ path: "auth-callback" });

  if (__DEV__) console.log(`[auth] Add this to Supabase Redirect URLs: ${redirectTo}`);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true, // we open the browser ourselves so we can read the result
      // Basic sign-in only (no verification needed). Google Calendar sync will need, when we build it:
      //   scopes: "https://www.googleapis.com/auth/calendar",
      //   queryParams: { access_type: "offline", prompt: "consent" },
      // and that scope triggers Google's app verification for anyone outside your test-user list.
    },
  });
  if (error || !data?.url) return error?.message ?? "Could not start Google sign-in.";

  if (__DEV__) {
    const sent = new URL(data.url).searchParams.get("redirect_to");
    console.log(`[auth] project: ${new URL(data.url).host} | redirect_to sent: ${sent}`);
  }
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (__DEV__) {
    // Address only (no query/hash), so tokens never reach the logs.
    const where = result.type === "success" ? result.url.split(/[?#]/)[0] : "(no url)";
    console.log(`[auth] browser result: ${result.type} → ${where}`);
  }
  if (result.type !== "success") return null; // user closed the browser: not an error

  // PKCE returns ?code=…, the implicit flow returns #access_token=…&refresh_token=…
  const url = new URL(result.url);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const failure = url.searchParams.get("error_description") ?? hash.get("error_description");
  if (failure) return failure;

  const code = url.searchParams.get("code");
  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return exchangeError?.message ?? null;
  }
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (accessToken && refreshToken) {
    const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return sessionError?.message ?? null;
  }
  return "Google sign-in finished but no session was returned.";
}
