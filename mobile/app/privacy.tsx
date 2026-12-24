import { ScrollView } from "react-native";

import { Text } from "@/components/Themed";
import { styles } from "@/src/ui";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What miji keeps",
    body:
      "Your account (the email and name from Google or Apple), and what you add: pets and their details (name, species, birthday, weight, rabies status, temperament, photo), care logs, daily goals, journal entries, appointments, and each pet’s coins and room items.",
  },
  {
    title: "Where it is stored",
    body:
      "On Supabase, a hosted database. Only you can read your data, plus people you share a pet with (they see that pet only). Photos are stored in a public file bucket, so anyone who has a photo’s exact link can open it.",
  },
  {
    title: "Location",
    body:
      "Only if you allow it, and only when you open Pet stores. The approximate area is sent to OpenStreetMap/Nominatim and Foursquare to find pet stores nearby. It is not saved in your account.",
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
      "Settings → Delete my account removes your account and everything you own, including pets you own for anyone you shared them with. Photos you uploaded are removed too.",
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
