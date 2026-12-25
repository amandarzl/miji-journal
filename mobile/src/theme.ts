// The app's look, taken from the Figma Make design. Change colours and fonts here.
import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import { Appearance, Platform, type TextStyle } from "react-native";

export type ThemeMode = "system" | "light" | "dark";

// Styles are built once, as the app starts, so the choice has to be read right away: a small file on phones, localStorage on the web.
const themeFile = () => new File(Paths.document, "theme.txt");

function storedMode(): ThemeMode {
  try {
    const value = Platform.OS === "web" ? globalThis.localStorage?.getItem("theme") : themeFile().textSync();
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system"; // nothing chosen yet
  }
}

// Forcing light or dark also sets the keyboard, pop-ups and date pickers. The web has no setColorScheme.
const forceScheme = (mode: ThemeMode) => Appearance.setColorScheme?.(mode === "system" ? "unspecified" : mode);

export let themeMode = storedMode();
// Not for "system": the phone applies this a moment later, so reading right after would still give the old colour.
if (themeMode !== "system") forceScheme(themeMode);
export let isDark = (themeMode === "system" ? Appearance.getColorScheme() : themeMode) === "dark";

const LIGHT = {
  screen: "#f8f7f3",
  card: "#ffffff",
  sheet: "#f7f8ef",
  journal: "#fcf4de", // the Journal's paper: the pet passport's tab-bar yellow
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
  softInk: "#435b4c",
  tile: "rgba(255, 255, 255, 0.7)",
  tabOn: "#e4efdb",
  chip: "#f2f3ef",
  countBg: "#e8f0df",
  streakBg: "#eaf1e2",
  streakLine: "#d5e1cc",
  warmInk: "#72512f",
  dayDot: "#855521",
  grabber: "#aebbb0",
  placeholder: "#6b7a72",
};

const DARK: typeof LIGHT = {
  screen: "#101713",
  card: "#1a231e",
  sheet: "#18211b",
  journal: "#1f1c12",
  ink: "#e8efe9",
  inkSoft: "#d3ded6",
  muted: "#9fb0a5",
  green: "#468a6a", // still carries white text on buttons
  greenText: "#a9d4ba",
  link: "#9fcdb0",
  mint: "#dcefc8",
  pill: "#27362d",
  selected: "#23392d",
  line: "#2c3a31",
  inputLine: "#47594d",
  progress: "#8fb37a",
  progressTrack: "#29352d",
  coin: "#f5c95f",
  coinInk: "#614919",
  sand: "#33291b",
  sandInk: "#e3cba9",
  avatar: "#3a3224",
  danger: "#ff8a80",
  softInk: "#b7c9bc",
  tile: "rgba(255, 255, 255, 0.08)",
  tabOn: "#27362d",
  chip: "#27322b",
  countBg: "#27362d",
  streakBg: "#1d2a21",
  streakLine: "#2f4235",
  warmInk: "#e3c197",
  dayDot: "#e3b77f",
  grabber: "#4d5f53",
  placeholder: "#86978c",
};

/** Changed in place when the theme changes, so read it while drawing, not into a constant. */
export const C = { ...(isDark ? DARK : LIGHT) };


const CARE_LIGHT = {
  walk: { bg: "#dcefc8", ink: "#3d6b38" },
  meal: { bg: "#fee3c4", ink: "#a65d21" },
  sleep: { bg: "#ebe4f7", ink: "#584274" },
  health: { bg: "#f9d5dc", ink: "#9a4355" },
  weight: { bg: "#d9e8f8", ink: "#3e678e" },
};

const CARE_DARK: typeof CARE_LIGHT = {
  walk: { bg: "#243a22", ink: "#b4e0a8" },
  meal: { bg: "#3d2c1a", ink: "#f5c18a" },
  sleep: { bg: "#2e2640", ink: "#cdbbf0" },
  health: { bg: "#3d232a", ink: "#f2aebc" },
  weight: { bg: "#1f2f40", ink: "#a9cdef" },
};

/** Background and icon colour for each kind of care. */
export const CARE_COLORS = { ...(isDark ? CARE_DARK : CARE_LIGHT) };

let version = 0;
const listeners = new Set<() => void>();

function apply(dark: boolean) {
  isDark = dark;
  Object.assign(C, dark ? DARK : LIGHT);
  Object.assign(CARE_COLORS, dark ? CARE_DARK : CARE_LIGHT);
  version += 1;
  listeners.forEach((redraw) => redraw());
}

const followPhone = () => {
  if (themeMode === "system") apply(Appearance.getColorScheme() === "dark");
};
Appearance.addChangeListener(followPhone);

/** Saves the choice and redraws every screen in the new colours, without restarting. */
export async function setThemeMode(mode: ThemeMode) {
  themeMode = mode;
  forceScheme(mode);
  if (mode === "system") {
    followPhone();
    // The phone drops the forced colour a moment later; asking again then reads its own setting.
    setTimeout(() => {
      if (themeMode !== "system") return;
      forceScheme("system");
      followPhone();
    }, 500);
  } else apply(mode === "dark");

  if (Platform.OS === "web") globalThis.localStorage?.setItem("theme", mode);
  else {
    const file = themeFile();
    file.create({ overwrite: true });
    await file.write(mode);
  }
}

/** Every page calls this, so it redraws when the colours change. */
export function useTheme() {
  return useSyncExternalStore(
    (redraw) => {
      listeners.add(redraw);
      return () => void listeners.delete(redraw);
    },
    () => version,
    () => version,
  );
}

/** Styles that use colours: built when first read, once for light and once for dark. */
export function themed<T extends object>(make: () => T): T {
  const built: { light?: T; dark?: T } = {};
  return new Proxy({} as T, { get: (_, key) => (built[isDark ? "dark" : "light"] ??= make())[key as keyof T] });
}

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
