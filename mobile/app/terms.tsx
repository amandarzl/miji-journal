import { LegalPage } from "@/src/LegalPage";
import { useTheme } from "@/src/theme";

const UPDATED = "December 25, 2026";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "Using MiJi",
    body: "MiJi is a journal for looking after your pets. By creating an account or using the app, you agree to these terms and to the Privacy Policy. If you are under 18, use MiJi with a parent or guardian’s permission.",
  },
  {
    title: "Your account",
    body: "Give your own name and email, keep your password to yourself, and tell us if you think someone else is using your account. You are responsible for what is done with it.",
  },
  {
    title: "What you add",
    body: "Your notes, photos, videos, voice notes and pet details stay yours. You allow MiJi to store them and show them to you and the people you share a pet with, only so the app can work.",
  },
  {
    title: "What isn’t allowed",
    body: "Don’t add anything illegal, hurtful or that you have no right to use, including other people’s private information. Don’t try to get into other people’s data, or to disrupt or misuse the service. An account that does this may be removed.",
  },
  {
    title: "Not veterinary advice",
    body: "MiJi records what you tell it. It does not diagnose or treat. If your pet is unwell, contact a vet.",
  },
  {
    title: "Reminders and other services",
    body: "Reminders can be late or not arrive, for example if notifications are off, so don’t rely on MiJi alone for medicine or appointments. Maps, place details, song search, Google sign-in and Google Calendar come from other companies, and their own terms apply.",
  },
  {
    title: "The service",
    body: "MiJi is offered as it is. It may change, have faults or stop working, so keep your own copy of anything you can’t lose. As far as the law allows, we are not responsible for loss caused by this. Nothing here takes away rights the law gives you.",
  },
  {
    title: "Ending your account",
    body: "You can stop at any time with Settings → Delete my account.",
  },
  {
    title: "Changes and contact",
    body: "If these terms change, the date above changes too. Questions: inquire.miji@gmail.com",
  },
];

export default function Terms() {
  useTheme();
  return <LegalPage title="Terms of use" updated={UPDATED} sections={SECTIONS} />;
}
