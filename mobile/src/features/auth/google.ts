import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

import { supabase } from "@/src/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

type Result = { error: string | null; closed?: boolean; calendarToken?: string | null };

/**
 * Sign in with Google through Supabase. Returns an error message, or null on success
 * (the AuthProvider picks the new session up from onAuthStateChange).
 *
 * The redirect URL printed in dev must be listed under Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export async function signInWithGoogle(): Promise<string | null> {
  return (await openGoogle()).error;
}

/**
 * Ask Google to let MiJi add calendar events. Only asked when someone uses it, so signing in stays basic.
 * "closed" means the person backed out.
 */
export async function connectGoogleCalendar(): Promise<{ token: string } | { error: string }> {
  const before = (await supabase.auth.getSession()).data.session;
  if (!before) return { error: "Sign in again." };
  const result = await openGoogle({
    scopes: "https://www.googleapis.com/auth/calendar.events",
    queryParams: before.user.email ? { login_hint: before.user.email } : undefined,
  });
  if (result.error) return { error: result.error };
  if (result.closed) return { error: "closed" };
  // Picking a different Google account would sign into someone else: put the first one back.
  const now = (await supabase.auth.getSession()).data.session;
  if (now?.user.id !== before.user.id) {
    await supabase.auth.setSession({ access_token: before.access_token, refresh_token: before.refresh_token });
    return { error: `Choose the Google account you use for MiJi${before.user.email ? ` (${before.user.email})` : ""}.` };
  }
  return result.calendarToken ? { token: result.calendarToken } : { error: "Google didn’t give calendar permission. Try again." };
}

async function openGoogle(extra: { scopes?: string; queryParams?: Record<string, string> } = {}): Promise<Result> {
  const redirectTo = AuthSession.makeRedirectUri({ path: "auth-callback" });

  if (__DEV__) console.log(`[auth] Add this to Supabase Redirect URLs: ${redirectTo}`);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true, // we open the browser ourselves so we can read the result
      ...extra,
    },
  });
  if (error || !data?.url) return { error: error?.message ?? "Could not start Google sign-in." };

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
  if (result.type !== "success") return { error: null, closed: true }; // user closed the browser: not an error

  // PKCE returns ?code=…, the implicit flow returns #access_token=…&refresh_token=…
  const url = new URL(result.url);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const failure = url.searchParams.get("error_description") ?? hash.get("error_description");
  if (failure) return { error: failure };

  const code = url.searchParams.get("code");
  if (code) {
    const { data: exchanged, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return { error: exchangeError?.message ?? null, calendarToken: exchanged.session?.provider_token };
  }
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (accessToken && refreshToken) {
    const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return { error: sessionError?.message ?? null, calendarToken: hash.get("provider_token") };
  }
  return { error: "Google sign-in finished but no session was returned." };
}
