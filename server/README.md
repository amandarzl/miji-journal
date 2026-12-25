# MiJi calendar server

Puts a MiJi appointment in the person's Google Calendar. The app calls `POST /api/calendar/sync`
with the person's Supabase sign-in and a Google permission. The server reads the appointment as that
person (row-level security applies), then adds the event, or updates it if it is already there.

## 1. Google (once)

In [Google Cloud console](https://console.cloud.google.com), open the project that holds the Google
sign-in client Supabase uses.

1. APIs & Services, Library: enable **Google Calendar API**.
2. Google Auth Platform, Data access: add the scope `https://www.googleapis.com/auth/calendar.events`.
3. Google Auth Platform, Audience: while the app is in Testing, add your Google account under **Test users**.

Google shows "Google hasn't verified this app" until the app passes its review. Test users can continue past it.

## 2. Try it from this computer

Phone and computer on the same Wi-Fi.

1. `server/.env` needs `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
2. `mobile/.env`: `EXPO_PUBLIC_API_URL=http://<this computer's Wi-Fi address>:4000/api`
3. In `server`: `npm run dev` (allow it if Windows Firewall asks).
4. In `mobile`: `npx expo start -c`
5. In the app, open a scheduled appointment and tap **Add to Google Calendar**.

## 3. Host it (so it works without your computer)

On [Render](https://render.com): New, Web Service, pick the GitHub repository.

| Setting | Value |
|---|---|
| Root Directory | `server` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Environment | `SUPABASE_URL`, `SUPABASE_ANON_KEY` |

Do not add the service role key or the Google client secret; the server no longer uses them.

Then set `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com/api` in `mobile/.env` and restart Expo
with `npx expo start -c`. A free service sleeps when idle, so the first tap can take about a minute.

## Not covered yet

Cancelling or deleting an appointment in MiJi does not remove it from Google Calendar.
