// Puts an appointment in Google Calendar through the MiJi server (server/).
import { connectGoogleCalendar } from "@/src/features/auth/google";
import { supabase } from "@/src/lib/supabase";

/** Where the server is, ending in /api. Without it the button is not shown. */
export const CALENDAR_API = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

// Google's permission lasts an hour. It is kept only while the app is open, never saved.
let kept: { userId: string; token: string; until: number } | null = null;

/** Returns null when added, "closed" if the person backed out of Google, or an error message. */
export async function addToGoogleCalendar(appointmentId: string): Promise<string | null> {
  const before = (await supabase.auth.getSession()).data.session;
  if (!before) return "Sign in again.";

  if (!kept || kept.userId !== before.user.id || kept.until < Date.now()) {
    const granted = await connectGoogleCalendar();
    if ("error" in granted) return granted.error;
    kept = { userId: before.user.id, token: granted.token, until: Date.now() + 50 * 60_000 };
  }

  const session = (await supabase.auth.getSession()).data.session;
  if (!session) return "Sign in again.";

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 70_000); // a free server can take a minute to wake
  try {
    const response = await fetch(`${CALENDAR_API}/calendar/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ appointmentId, googleAccessToken: kept.token }),
      signal: stop.signal,
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
    if (body.code === "google") kept = null; // ask Google again next time
    return body.error ?? "Couldn’t add it to Google Calendar.";
  } catch {
    return "Couldn’t reach the calendar server. Check your connection and try again.";
  } finally {
    clearTimeout(timer);
  }
}
