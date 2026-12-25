import { router } from "expo-router";
import { Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { C } from "@/src/theme";
import { IconButton, styles } from "@/src/ui";

const UPDATED = "December 25, 2026";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What MiJi keeps",
    body:
      "Your account: your name and email, from Google or from the sign-up form. If you sign up with an email, your password is handled by Supabase, which stores it scrambled; MiJi can’t read it.\n\nWhat you add: pets and their details (name, species, birthday, weight, rabies status, temperament, photo), care logs, daily goals, appointments, and your Journal (notes, photos, videos, voice notes, songs, links, collections and place names).",
  },
  {
    title: "Camera, microphone and photos",
    body:
      "Used only when you use them: to take a photo or video, record a voice note, or pick pictures from your phone. MiJi gets the pictures you take or choose, not the rest of your library.",
  },
  {
    title: "Where it is stored",
    body:
      "On Supabase, a hosted database. Your Journal photos, videos and voice notes are private to you and the people you share that pet with; they open through links that expire after an hour. Pet profile photos are in a public file bucket, so anyone who has a photo’s exact link can open it. A few settings and your sign-in are kept on your phone.",
  },
  {
    title: "Location",
    body:
      "Only if you allow it. In Pet stores, your approximate area is sent to OpenStreetMap/Nominatim and Foursquare to find places nearby, and is not saved. When you start a Journal note, your phone’s maps service turns your position into a city name, and only that name is saved with the note. You can change or remove it before saving.",
  },
  {
    title: "Other services",
    body:
      "Google sign-in: Google confirms who you are.\nAccount emails: the links and codes for confirming your email or changing your password are sent to your address.\nSong search: what you type is sent to Apple’s iTunes search.\nGoogle Calendar: only when you tap Add or Update, the appointment’s title, pet name, time, place and notes go through MiJi’s server to your calendar. Google’s permission is not saved.",
  },
  {
    title: "Notifications",
    body: "Appointment reminders are scheduled on your phone. They are not sent from a server.",
  },
  {
    title: "Sharing",
    body:
      "People you share a pet with see that pet’s details, care, appointments and Journal. A note or appointment you send yourself goes to whoever you choose. Your data is not sold, and there are no ads or trackers.",
  },
  {
    title: "Deleting your data",
    body:
      "Settings → Delete my account removes your account and everything you own, including pets you own for anyone you shared them with. Profile photos and your pets’ Journal photos, videos and voice notes are removed too. Notes you added to a pet someone else shared with you stay with that pet. Appointments already added to Google Calendar stay there until you delete them in Google.",
  },
  {
    title: "Contact",
    body: "Questions about your data or this policy: inquire.miji@gmail.com",
  },
];

export default function Privacy() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  // An iPhone modal already sits below the status bar; Android's covers the whole screen.
  const top = Platform.OS === "ios" ? 12 : insets.top + 8;
  // There may be nothing to go back to, for example after the app reloads on this page.
  const back = () => (router.canGoBack() ? router.back() : router.replace(session ? "/" : "/welcome"));

  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <View style={[styles.row, { paddingTop: top, paddingHorizontal: 12, paddingBottom: 4, backgroundColor: "transparent" }]}>
        <IconButton icon="back" label="Back" onPress={back} bg={C.card} />
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: "center", fontSize: 17, fontWeight: "600", marginRight: 44 }}>
          Privacy policy
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.muted}>Last updated {UPDATED}</Text>
        {SECTIONS.map((section) => (
          <View key={section.title} style={{ marginTop: 20, backgroundColor: "transparent" }}>
            <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: "600", marginBottom: 6 }}>
              {section.title}
            </Text>
            <Text style={{ lineHeight: 22 }}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
