// Personalization kept on this phone (AsyncStorage). Weights are still stored in kg in the database.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { formatClockIso, type TimeFormat, type WeightUnit } from "./logic";

export type Prefs = {
  /** Default "remind me N minutes before" for new appointments; null = no reminder. */
  reminderMinutes: number | null;
  weightUnit: WeightUnit;
  timeFormat: TimeFormat;
};

export const DEFAULT_PREFS: Prefs = { reminderMinutes: 60, weightUnit: "kg", timeFormat: "12h" };
const KEY = "prefs:v1";

/** Accept only well-formed stored values; anything else falls back to the default. */
export function sanitizePrefs(raw: unknown): Prefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const m = r.reminderMinutes;
  return {
    reminderMinutes: m === null ? null : typeof m === "number" && Number.isInteger(m) && m >= 0 && m <= 10080 ? m : DEFAULT_PREFS.reminderMinutes,
    weightUnit: r.weightUnit === "lb" ? "lb" : "kg",
    timeFormat: r.timeFormat === "24h" ? "24h" : "12h",
  };
}

type PrefsState = { prefs: Prefs; loaded: boolean; setPrefs: (patch: Partial<Prefs>) => void };
const PrefsContext = createContext<PrefsState>({ prefs: DEFAULT_PREFS, loaded: false, setPrefs: () => {} });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setState] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setState(sanitizePrefs(raw ? JSON.parse(raw) : null)))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setState((cur) => {
      const next = sanitizePrefs({ ...cur, ...patch });
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, loaded, setPrefs }), [prefs, loaded, setPrefs]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);

/** Formats an ISO timestamp as a clock time in the user's chosen 12h/24h format. */
export function useTimeOf(): (iso: string) => string {
  const { prefs } = usePrefs();
  return (iso) => formatClockIso(iso, prefs.timeFormat);
}
