# MiJi Journal

A pet care journal for your phone: keep a private photo journal of your pet, log daily care, and plan vet and grooming visits.

## What it does

- **Journal:** notes with up to 4 photos or videos, voice recordings, a song, a link, the time and the city. In-app camera (tap for a photo, hold for a video of up to 15 seconds), full-screen viewer with crop, collections, search, a date strip and share pictures.
- **Care:** log walks, meals, sleep, health and weight, set daily goals and keep a streak.
- **Calendar:** appointments with phone reminders, Upcoming / Completed / Cancelled tabs, sharing, and adding to Google Calendar.
- **Pets:** a pet passport for each pet, and sharing a pet with family or a caretaker.
- **Pet stores:** find stores, vets and groomers nearby.
- **Accounts:** email and password, or Google. Password reset by emailed code, and account deletion.

## Built with

| Part | Folder | Tools |
|---|---|---|
| Phone app | `mobile/` | Expo (SDK 58), React Native, TypeScript, expo-router |
| Database, sign-in and files | `supabase/` | Supabase: PostgreSQL with row-level security, Auth, Storage |
| Google Calendar server | `server/` | Node.js, Express, TypeScript |

The app talks to Supabase directly. The server is only needed for Google Calendar.

## Setup

You need Node.js, a [Supabase](https://supabase.com) project and the Expo Go app on your phone.

### 1. Database

In the Supabase SQL editor:

- **New project:** run `supabase/schema.sql`. It drops and recreates the tables, so never use it on a database with data you want to keep.
- **Existing project:** run the files in `supabase/migrations/` that you haven't run yet, in number order.

### 2. Sign-in

In Supabase, under **Authentication**:

1. **URL Configuration → Redirect URLs:** add the address the app prints in the terminal when you tap Continue with Google.
2. **Providers:** turn on Google, with a client ID and secret from Google Cloud. Keep Email on, with **Confirm email**.
3. **Emails → SMTP Settings:** add your own email sender. Supabase's built-in one only sends to members of your Supabase team. For Gmail: host `smtp.gmail.com`, port `465`, and an app password.
4. **Emails → Templates → Reset password:** include `{{ .Token }}`, the code people type in the app.

### 3. App settings

Create `mobile/.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>

# Optional: Google Calendar (see server/README.md)
EXPO_PUBLIC_API_URL=http://<computer's Wi-Fi address>:4000/api

# Optional: phone numbers, websites and opening hours for pet stores
EXPO_PUBLIC_FOURSQUARE_API_KEY=
EXPO_PUBLIC_GOOGLE_PLACES_API_KEY=
```

Everything starting with `EXPO_PUBLIC_` ends up inside the app, so never put a secret key there. `.env` files are not committed.

### 4. Run

```
cd mobile
npm install
npx expo start
```

Scan the QR code with your phone. After changing `.env` or installing a package, restart with `npx expo start --clear`.

### 5. Google Calendar (optional)

Follow [server/README.md](server/README.md).

## Checks

In `mobile/`:

```
npx tsc --noEmit
npm run lint
```

In `server/`: `npm run build`.

## Good to know

- MiJi is made for Android and iPhone. The web version is not supported.
- A visit is marked completed only when you tap **Mark completed**.
- Cancelling or deleting an appointment does not remove it from Google Calendar.
- Videos are not included in share pictures.
- The bars on a voice recording are decoration, not the real sound.
