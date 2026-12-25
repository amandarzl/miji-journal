import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { usePets } from "@/src/features/pets/PetProvider";

import { fetchGoals, fetchLogs, fetchLogTimes } from "./api";
import { DEFAULT_GOALS, type CareLog, type Goals } from "./logic";

/** Loads the selected pet's logs and goals; reloads whenever the screen regains focus. */
export function useCare() {
  const { pet } = usePets();
  const [logs, setLogs] = useState<CareLog[]>([]);
  const [history, setHistory] = useState<{ logged_at: string }[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!pet) {
      setLogs([]);
      setHistory([]);
      setLoading(false);
      return;
    }
    try {
      const [l, g, h] = await Promise.all([fetchLogs(pet.id), fetchGoals(pet.id), fetchLogTimes(pet.id)]);
      setLogs(l);
      setGoals(g);
      setHistory(h);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load data.");
    } finally {
      setLoading(false);
    }
  }, [pet]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { logs, history, goals, loading, error, reload };
}
