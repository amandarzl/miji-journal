// The app's look, taken from the Figma Make design. Change colours and fonts here.
import type { TextStyle } from "react-native";

export const C = {
  screen: "#f8f7f3",
  card: "#ffffff",
  sheet: "#f7f8ef",
  ink: "#24372f",
  inkSoft: "#31453b",
  muted: "#53635b",
  green: "#234e3d",
  greenText: "#31513e",
  link: "#3f6650",
  mint: "#dcefc8",
  pill: "#e7efdc",
  selected: "#edf4e8",
  line: "#e2e6de",
  inputLine: "#bac8bb",
  progress: "#6f905d",
  progressTrack: "#edf0ea",
  coin: "#f5c95f",
  coinInk: "#614919",
  sand: "#f7e7d2",
  sandInk: "#675443",
  avatar: "#e6d9c5",
  danger: "#b3261e",
} as const;

/** The Customize sheet. */
export const SHEET = { bg: "#eef4ea", card: "#dfe8d7", accent: "#4a7748", grabber: "#b4c1b4", line: "#dbe5d5" } as const;

/** Background and icon colour for each kind of care. */
export const CARE_COLORS = {
  walk: { bg: "#dcefc8", ink: "#3d6b38" },
  meal: { bg: "#fee3c4", ink: "#a65d21" },
  sleep: { bg: "#ebe4f7", ink: "#584274" },
  health: { bg: "#f9d5dc", ink: "#9a4355" },
  weight: { bg: "#d9e8f8", ink: "#3e678e" },
} as const;

export const SHADOW = {
  soft: { boxShadow: "0px 4px 16px rgba(36, 55, 47, 0.06)" },
  raised: { boxShadow: "0px 12px 38px rgba(36, 55, 47, 0.11)" },
} as const;

/** Each weight of DM Sans is its own font file, so a weight has to be turned into a font name. */
export function fontFor(weight: TextStyle["fontWeight"]): string {
  const n = weight === "bold" ? 700 : Number(weight) || 400;
  if (n >= 700) return "DMSans_700Bold";
  if (n >= 600) return "DMSans_600SemiBold";
  if (n >= 500) return "DMSans_500Medium";
  return "DMSans_400Regular";
}
