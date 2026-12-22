import { router } from "expo-router";
import { Alert, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { ageLabel, rabiesLabel } from "@/src/features/pets/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { formatWeight } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { PetAvatar } from "@/src/PetAvatar";
import { Button, LoadError, styles } from "@/src/ui";

export default function Pets() {
  const { pets, pet, select, deletePet, error, retry } = usePets();
  const { session } = useAuth();

  const confirmDelete = (id: string, name: string) =>
    Alert.alert(`Delete ${name}?`, `This permanently deletes ${name}’s profile, care entries, appointments and room. It can’t be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deletePet(id);
          if (err) Alert.alert("Could not delete", err);
        },
      },
    ]);

  const { prefs } = usePrefs();

  if (pets.length === 0 && error) return <LoadError message={error} onRetry={retry} />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.h1}>My pets</Text>
      {pets.length === 0 && <Text style={styles.muted}>No pets yet.</Text>}
      {pets.map((p) => {
        const active = p.id === pet?.id;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => select(p.id)}
            style={[styles.card, active && { borderColor: "#2f6f55", borderWidth: 2 }]}>
            <View style={[styles.row, { backgroundColor: "transparent", marginBottom: 4 }]}>
              <PetAvatar url={p.avatar_url} name={p.name} size={44} />
              <Text style={{ fontWeight: "700", flexShrink: 1 }}>
                {p.name}
                {active ? "  (selected)" : ""}
              </Text>
            </View>
            <Text style={styles.muted}>
              {[p.species, p.breed].filter(Boolean).join(" · ")}
              {p.weight_kg != null ? ` · ${formatWeight(p.weight_kg, prefs.weightUnit)}` : ""}
            </Text>
            {p.date_of_birth ? (
              <Text style={styles.muted}>
                Born {p.date_of_birth}
                {ageLabel(p.date_of_birth) ? ` · ${ageLabel(p.date_of_birth)} old` : ""}
              </Text>
            ) : null}
            {[["Rabies", rabiesLabel(p.rabies_status, p.rabies_date)], ["Temperament", p.temperament], ["Diet", p.diet], ["Vet", p.vet_name], ["Insurance", p.insurance]].map(([label, value]) =>
              value ? (
                <Text key={label}>
                  <Text style={{ fontWeight: "600" }}>{label}: </Text>
                  {value}
                </Text>
              ) : null,
            )}
            {p.medical_notes ? <Text style={{ marginTop: 4 }}>{p.medical_notes}</Text> : null}
            <View style={[styles.row, { flexWrap: "wrap" }]}>
              <Button title="Edit" secondary onPress={() => router.push({ pathname: "/pet-form", params: { id: p.id } })} />
              <Button title={p.owner_id === session?.user.id ? "Share" : "Sharing"} secondary onPress={() => router.push({ pathname: "/pet-members", params: { id: p.id } })} />
              {p.owner_id === session?.user.id ? <Button title="Delete" secondary onPress={() => confirmDelete(p.id, p.name)} /> : null}
            </View>
          </Pressable>
        );
      })}
      <Button title="Add a pet" onPress={() => router.push("/pet-form")} />
      <View style={{ height: 24 }} />
      <Button title="Settings" secondary onPress={() => router.push("/settings")} />
    </ScrollView>
  );
}
