import { router } from "expo-router";
import { useStandaloneRedirect } from "@/src/features/profile/useStandaloneRedirect";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";

import { Text } from "@/components/Themed";
import { DurationField } from "@/src/DurationField";
import { fetchGoals, saveGoals } from "@/src/features/care/api";
import { usePets } from "@/src/features/pets/PetProvider";
import { Button, ErrorText, Field, styles } from "@/src/ui";
import { useTheme } from "@/src/theme";

const intIn = (raw: string, min: number, max: number) => {
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export default function GoalsScreen() {
  useTheme();
  useStandaloneRedirect();
  const { pet } = usePets();
  const [activity, setActivity] = useState<number | null>(null); // minutes
  const [meals, setMeals] = useState("");
  const [sleep, setSleep] = useState<number | null>(null); // minutes
  const [error, setError] = useState("");

  useEffect(() => {
    if (!pet) return;
    fetchGoals(pet.id)
      .then((g) => {
        setActivity(g.activity);
        setMeals(String(g.meals));
        setSleep(g.sleep);
      })
      .catch((e: Error) => setError(e.message));
  }, [pet]);

  if (!pet) return null;

  const save = async () => {
    const m = intIn(meals, 0, 99);
    if (activity === null || sleep === null || m === null) {
      setError("Fill in activity, meals and sleep (use 0 for none). Meals: 0–99.");
      return;
    }
    const err = await saveGoals(pet.id, { activity, meals: m, sleep });
    if (err) setError(err);
    else router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>{pet.name}’s daily goals</Text>
      <DurationField label="Activity" value={activity} onChange={setActivity} />
      <Field label="Meals" value={meals} onChangeText={setMeals} keyboardType="number-pad" />
      <DurationField label="Sleep" value={sleep} onChange={setSleep} />
      <ErrorText>{error}</ErrorText>
      <Button title="Save goals" onPress={save} />
    </ScrollView>
  );
}
