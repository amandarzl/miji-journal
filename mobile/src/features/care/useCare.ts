import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { usePets } from "@/src/features/pets/PetProvider";

import { fetchCoinBalance, fetchGoals, fetchLogs } from "./api";
import { DEFAULT_GOALS, type CareLog, type Goals } from "./logic";

/** Loads the selected pet's logs, goals and the user's coin balance; reloads whenever the screen regains focus. */
export function useCare() {
  const { pet } = usePets();
  const [logs, setLogs] = useState<CareLog[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [coins, setCoins] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!pet) {
      setLogs([]);
      setLoading(false);
      return;
    }
    try {
      const [l, g, c] = await Promise.all([fetchLogs(pet.id), fetchGoals(pet.id), fetchCoinBalance()]);
      setLogs(l);
      setGoals(g);
      setCoins(c);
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

  return { logs, goals, coins, loading, error, reload };
}
