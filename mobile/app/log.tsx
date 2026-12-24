import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { addLog, deleteLog, fetchCoinBalance, fetchLog, updateLog } from "@/src/features/care/api";
import { CARE_CATEGORIES, validateAmount, type CareCategory } from "@/src/features/care/logic";
import { DurationField } from "@/src/DurationField";
import { usePets } from "@/src/features/pets/PetProvider";
import { weightInputValue } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { Button, ErrorText, Field, styles } from "@/src/ui";

const amountLabelFor = (category: CareCategory, weightUnit: string): string =>
  ({
    walk: "Walk length",
    meal: "Number of meals",
    sleep: "Time asleep",
    weight: `Weight (${weightUnit})`,
    health: "",
  })[category];

/** Add a care entry, or edit one (amount and note) when opened with ?id=<entryId>. */
export default function LogCare() {
  const { pet } = usePets();
  const { prefs } = usePrefs();
  const params = useLocalSearchParams<{ category?: string; id?: string }>();
  const editingId = params.id;
  const initial = CARE_CATEGORIES.some((c) => c.key === params.category) ? (params.category as CareCategory) : "walk";
  const [category, setCategory] = useState<CareCategory>(initial);
  const [amount, setAmount] = useState(initial === "meal" ? "1" : "");
  const [minutes, setMinutes] = useState<number | null>(null); // walk / sleep length, from the Hours + Minutes boxes
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingEntry, setLoadingEntry] = useState(Boolean(editingId));
  const [saved, setSaved] = useState<string | null>(null); // confirmation text once the entry is stored

  // Editing: load the stored entry into the form once.
  useEffect(() => {
    if (!editingId) return;
    let cancelled = false;
    fetchLog(editingId)
      .then((log) => {
        if (cancelled) return;
        if (!log) {
          setError("This entry no longer exists.");
        } else {
          const c = log.category as CareCategory;
          setCategory(c);
          setNotes(log.notes ?? "");
          if (c === "walk" || c === "sleep") setMinutes(log.amount);
          else if (c === "weight") setAmount(weightInputValue(log.amount, prefs.weightUnit));
          else if (log.amount != null) setAmount(String(log.amount));
        }
        setLoadingEntry(false);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setLoadingEntry(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingId, prefs.weightUnit]);

  if (!pet) return null;
  if (loadingEntry) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const pick = (next: CareCategory) => {
    setCategory(next);
    setAmount(next === "meal" ? "1" : "");
    setMinutes(null);
    setError("");
  };

  const save = async () => {
    const check = validateAmount(category, category === "walk" || category === "sleep" ? String(minutes ?? "") : amount, prefs.weightUnit);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    if (category === "health" && !notes.trim()) {
      setError("Add a note describing the health update.");
      return;
    }
    setBusy(true);
    if (editingId) {
      const err = await updateLog(editingId, { amount: check.amount, notes });
      setBusy(false);
      if (err) setError(err);
      else router.back();
      return;
    }
    const before = await fetchCoinBalance(pet.id).catch(() => null);
    const err = await addLog({ petId: pet.id, category, amount: check.amount, notes });
    if (err) {
      setBusy(false);
      setError(err);
      return;
    }
    // The database awards the coins (10 per entry, max 50 a day for each pet); read the balance again to report what really happened.
    const after = await fetchCoinBalance(pet.id).catch(() => null);
    setBusy(false);
    const earned = before !== null && after !== null ? after - before : null;
    setSaved(
      earned === null ? "Entry saved." : earned > 0 ? `Entry saved · +${earned} coins` : `Entry saved · ${pet.name} reached today’s coin limit, no coins this time.`,
    );
  };

  const confirmDelete = () =>
    Alert.alert("Delete entry?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const err = await deleteLog(editingId as string);
          if (err) setError(err);
          else router.back();
        },
      },
    ]);

  if (saved !== null) {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Saved</Text>
        <Text accessibilityRole="alert" style={{ marginBottom: 12 }}>
          {saved}
        </Text>
        <Button title="Done" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>{editingId ? `Edit entry for ${pet.name}` : `Log for ${pet.name}`}</Text>
      {editingId ? (
        <Text style={[styles.muted, { marginBottom: 12 }]}>{CARE_CATEGORIES.find((c) => c.key === category)?.label}</Text>
      ) : (
        <View style={[styles.row, { flexWrap: "wrap", marginBottom: 12 }]}>
          {CARE_CATEGORIES.map((c) => (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              accessibilityState={{ selected: c.key === category }}
              onPress={() => pick(c.key)}
              style={[styles.card, { marginBottom: 0, paddingVertical: 8 }, c.key === category && styles.cardSelected]}>
              <Text style={{ fontWeight: c.key === category ? "700" : "400" }}>{c.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {category === "walk" || category === "sleep" ? (
        <DurationField label={amountLabelFor(category, prefs.weightUnit)} value={minutes} onChange={setMinutes} />
      ) : category !== "health" ? (
        <Field label={amountLabelFor(category, prefs.weightUnit)} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      ) : null}
      <Field label={category === "health" ? "Note" : "Note (optional)"} value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80, paddingTop: 10 }} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? "Saving…" : editingId ? "Save changes" : "Save entry"} disabled={busy} onPress={save} />
      {editingId ? <Button title="Delete entry" secondary onPress={confirmDelete} /> : null}
    </ScrollView>
  );
}
