import { ScrollView } from "react-native";

import { Text } from "@/components/Themed";
import { styles } from "@/src/ui";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What miji keeps",
    body:
      "Your account (the email and name from Google or Apple), and what you add: pets and their details (name, species, birthday, weight, rabies status, temperament, photo), care logs, daily goals, appointments, and the notes, photos, voice notes, songs, links, collections and place names you add to the Journal. When you search for a song, what you type is sent to Apple’s iTunes search. When you tap Add to Google Calendar, that appointment’s title, pet name, time, place and notes are sent through MiJi’s server to your Google Calendar. Google’s permission is not saved.",
  },
  {
    title: "Where it is stored",
    body:
      "On Supabase, a hosted database. Only you can read your data, plus people you share a pet with (they see that pet only). Journal photos are private to you and the people you share that pet with; they open through links that expire after an hour. Pet profile photos are stored in a public file bucket, so anyone who has a profile photo’s exact link can open it.",
  },
  {
    title: "Location",
    body:
      "Only if you allow it. In Pet stores, the approximate area is sent to OpenStreetMap/Nominatim and Foursquare to find pet stores nearby, and is not saved. When you start a new Journal note, your phone’s maps service turns your position into a city name, and only that name is saved with the note. You can change or remove it before saving.",
  },
  {
    title: "Notifications",
    body: "Appointment reminders are scheduled on your phone. They are not sent from a server.",
  },
  {
    title: "Sharing",
    body: "Your data is not sold and there are no ads or trackers. It leaves your account only when you share a pet.",
  },
  {
    title: "Deleting your data",
    body:
      "Settings → Delete my account removes your account and everything you own, including pets you own for anyone you shared them with. Profile photos and your pets’ Journal photos are removed too. Notes you added to a pet someone else shared with you stay with that pet.",
  },
  {
    title: "Contact",
    body: "[Add the contact email for privacy questions here before publishing.]",
  },
];

export default function Privacy() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.muted}>This is a plain-language draft. Have it checked before a public release.</Text>
      {SECTIONS.map((s) => (
        <Text key={s.title} style={{ marginTop: 14 }}>
          <Text style={styles.h2}>{s.title}{"\n"}</Text>
          {s.body}
        </Text>
      ))}
    </ScrollView>
  );
}
