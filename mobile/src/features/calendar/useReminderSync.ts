import { useEffect } from "react";
import { AppState } from "react-native";

import { useAuth } from "@/src/features/auth/AuthProvider";
import { usePets } from "@/src/features/pets/PetProvider";

import { fetchUpcomingAppointments } from "./api";
import { syncAllReminders } from "./reminders";

/** Keeps this phone's reminders in step with the database: on sign-in, when pets load, and whenever the app comes back to the foreground. */
export function useReminderSync(): void {
  const { session } = useAuth();
  const { pets } = usePets();
  const signedIn = !!session;

  useEffect(() => {
    if (!signedIn) return;
    const names = Object.fromEntries(pets.map((p) => [p.id, p.name]));
    const run = () => {
      fetchUpcomingAppointments()
        .then((upcoming) => syncAllReminders(upcoming, names))
        .catch(() => {}); // offline or not allowed: leave the existing reminders as they are
    };
    run();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") run();
    });
    return () => sub.remove();
  }, [signedIn, pets]);
}
