import { router, useLocalSearchParams } from "expo-router";
import { useStandaloneRedirect } from "@/src/features/profile/useStandaloneRedirect";
import { useState } from "react";
import { Pressable, ScrollView } from "react-native";

import { useAuth } from "@/src/features/auth/AuthProvider";
import { removePetPhotoFile, pickAndUploadPetPhoto } from "@/src/features/pets/photo";
import { PetAvatar } from "@/src/PetAvatar";

import { Text, View } from "@/components/Themed";
import { GENDER_OPTIONS, RABIES_OPTIONS, validateRabiesDate } from "@/src/features/pets/logic";
import { usePets } from "@/src/features/pets/PetProvider";
import { KIND_OPTIONS, kindOf, type PetKind } from "@/src/features/pets/kinds";
import { DateField } from "@/src/DateField";
import { parseWeightInput, weightInputValue } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { Button, ChoiceChips, ErrorText, Field, styles } from "@/src/ui";
import { useTheme } from "@/src/theme";

/** Add a pet, or edit one when opened with ?id=<petId>. */
export default function PetForm() {
  useTheme();
  useStandaloneRedirect();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { pets, addPet, updatePet } = usePets();
  const existing = pets.find((p) => p.id === id);
  const { prefs } = usePrefs();
  const { session } = useAuth();
  const [photoUrl, setPhotoUrl] = useState<string | null>(existing?.avatar_url ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [name, setName] = useState(existing?.name ?? "");
  const [species, setSpecies] = useState(existing?.species ?? "");
  const [kind, setKind] = useState<PetKind | null>(existing ? kindOf(existing.species) : null);
  const [gender, setGender] = useState<string | null>(existing?.gender ?? null);
  const [breed, setBreed] = useState(existing?.breed ?? "");
  const [dob, setDob] = useState(existing?.date_of_birth ?? "");
  const [weight, setWeight] = useState(weightInputValue(existing?.weight_kg, prefs.weightUnit));
  const [notes, setNotes] = useState(existing?.medical_notes ?? "");
  const [diet, setDiet] = useState(existing?.diet ?? "");
  const [vet, setVet] = useState(existing?.vet_name ?? "");
  const [insurance, setInsurance] = useState(existing?.insurance ?? "");
  const [rabies, setRabies] = useState<string | null>(existing?.rabies_status ?? null);
  const [rabiesDate, setRabiesDate] = useState(existing?.rabies_date ?? "");
  const [temperament, setTemperament] = useState(existing?.temperament ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const changePhoto = async () => {
    if (!existing || !session) return;
    setError("");
    setPhotoBusy(true);
    const result = await pickAndUploadPetPhoto(session.user.id, existing.id);
    if (result.ok) {
      const err = await updatePet(existing.id, { name: existing.name, species: existing.species, avatar_url: result.url });
      if (err) setError(err);
      else setPhotoUrl(result.url);
    } else if (!result.canceled) {
      setError(result.error);
    }
    setPhotoBusy(false);
  };

  const removePhoto = async () => {
    if (!existing || !session) return;
    setPhotoBusy(true);
    const err = await updatePet(existing.id, { name: existing.name, species: existing.species, avatar_url: null });
    if (err) setError(err);
    else {
      setPhotoUrl(null);
      await removePetPhotoFile(session.user.id, existing.id);
    }
    setPhotoBusy(false);
  };

  const save = async () => {
    if (!name.trim() || !species.trim()) {
      setError(kind === "other" ? "Name and the kind of animal are required." : "Name is required, and choose Dog, Cat or Other.");
      return;
    }
    if (dob.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
      setError("Birthday must look like 2022-04-12.");
      return;
    }
    const rabiesError = validateRabiesDate(rabiesDate);
    if (rabiesError) {
      setError(rabiesError);
      return;
    }
    const kg = parseWeightInput(weight, prefs.weightUnit);
    if (kg === undefined) {
      setError(prefs.weightUnit === "lb" ? "Weight must be between 0 and 440 lb." : "Weight must be between 0 and 200 kg.");
      return;
    }
    setBusy(true);
    const input = {
      name: name.trim(),
      species: species.trim(),
      // Only sent when changed, so saving a pet still works on a database without the gender column (migration 011).
      ...(gender !== (existing?.gender ?? null) ? { gender } : {}),
      breed: breed.trim() || null,
      date_of_birth: dob.trim() || null,
      weight_kg: kg,
      medical_notes: notes.trim() || null,
      diet: diet.trim() || null,
      vet_name: vet.trim() || null,
      insurance: insurance.trim() || null,
      rabies_status: rabies,
      rabies_date: rabiesDate.trim() || null,
      temperament: temperament.trim().slice(0, 200) || null,
    };
    const err = existing ? await updatePet(existing.id, input) : await addPet(input);
    setBusy(false);
    if (err) setError(err);
    else router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>{existing ? `Edit ${existing.name}` : "Add a pet"}</Text>
      {existing && existing.owner_id === session?.user.id ? (
        <View style={[styles.row, { marginBottom: 12 }]}>
          <PetAvatar url={photoUrl} name={existing.name} size={72} />
          <Button title={photoBusy ? "Uploading…" : photoUrl ? "Change photo" : "Add photo"} secondary disabled={photoBusy} onPress={changePhoto} />
          {photoUrl ? <Button title="Remove" secondary disabled={photoBusy} onPress={removePhoto} /> : null}
        </View>
      ) : !existing ? (
        <Text style={[styles.muted, { marginBottom: 12 }]}>You can add a photo after saving the pet.</Text>
      ) : null}
      <Field label="Name" value={name} onChangeText={setName} />
      <Text style={styles.label}>Species</Text>
      <ChoiceChips
        options={KIND_OPTIONS}
        value={kind}
        onChange={(k) => {
          if (k === kind) return; // keeps older free text such as "Puppy"
          setKind(k);
          setSpecies(k === "dog" ? "Dog" : k === "cat" ? "Cat" : "");
        }}
      />
      {kind === "other" ? <Field label="What kind of animal?" value={species} onChangeText={setSpecies} placeholder="Rabbit, hamster, bird…" /> : null}
      <Text style={styles.label}>Gender (optional)</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {GENDER_OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: gender === o.key }}
            onPress={() => setGender(gender === o.key ? null : o.key)}
            style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, gender === o.key && styles.cardSelected]}>
            <Text>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Breed (optional)" value={breed} onChangeText={setBreed} />
      <DateField label="Birthday (optional)" value={dob} onChange={setDob} optional maximumDate={new Date()} />
      <Field label={`Weight in ${prefs.weightUnit} (optional)`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
      <Field label="Diet (optional)" value={diet} onChangeText={setDiet} placeholder="Chicken & brown rice" />
      <Field label="Vet (optional)" value={vet} onChangeText={setVet} />
      <Field label="Insurance (optional)" value={insurance} onChangeText={setInsurance} />
      <Text style={styles.label}>Rabies vaccination (optional)</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {RABIES_OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: rabies === o.key }}
            onPress={() => setRabies(rabies === o.key ? null : o.key)}
            style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, rabies === o.key && styles.cardSelected]}>
            <Text>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <DateField label="Last rabies vaccination (optional)" value={rabiesDate} onChange={setRabiesDate} optional maximumDate={new Date()} />
      <Field label="Personality traits (optional, separate with commas)" value={temperament} onChangeText={setTemperament} placeholder="Playful, friendly with dogs, nervous at the vet" maxLength={200} />
      <Field label="Medical notes (optional)" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80, paddingTop: 10 }} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? "Saving…" : "Save pet"} disabled={busy} onPress={save} />
    </ScrollView>
  );
}
