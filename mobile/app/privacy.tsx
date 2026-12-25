import { LegalPage } from "@/src/LegalPage";
import { useTheme } from "@/src/theme";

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
  useTheme();
  return <LegalPage title="Privacy policy" updated={UPDATED} sections={SECTIONS} />;
}
