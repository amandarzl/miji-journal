import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { usePets } from "@/src/features/pets/PetProvider";
import { supabase } from "@/src/lib/supabase";
import { Button, ChoiceChips, ErrorText, Field, styles } from "@/src/ui";
import { useTheme } from "@/src/theme";

type Member = { member_id: string; member_email: string | null; member_name: string | null; member_role: string };
type ShareRole = "caretaker" | "vet";
const ROLES: { key: ShareRole; label: string }[] = [
  { key: "caretaker", label: "Caretaker" },
  { key: "vet", label: "Vet" },
];

async function loadMembers(petId: string): Promise<Member[]> {
  const { data, error } = await supabase.rpc("list_pet_members", { p_pet_id: petId });
  if (error) throw new Error(error.message);
  return (data ?? []) as Member[];
}

/** Who can see and log for a pet. The owner can add people by email and remove them; anyone can leave a pet shared with them. */
export default function PetMembers() {
  useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { pets, refresh } = usePets();
  const { session } = useAuth();
  const pet = pets.find((p) => p.id === id);
  const me = session?.user.id;
  const isOwner = pet?.owner_id === me;

  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("caretaker");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    if (!id) return;
    try {
      setMembers(await loadMembers(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the list.");
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    loadMembers(id)
      .then((m) => {
        if (!cancelled) setMembers(m);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the list.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!pet || !id) return null;

  const add = async () => {
    setError("");
    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) return setError("Enter the email they use to sign in to miji.");
    setBusy(true);
    const { error: failure } = await supabase.rpc("share_pet", { p_pet_id: id, p_email: trimmed, p_role: role });
    setBusy(false);
    if (failure) return setError(failure.message);
    setEmail("");
    await reload();
  };

  const remove = (m: Member) => {
    const self = m.member_id === me;
    Alert.alert(self ? `Leave ${pet.name}?` : "Remove access?", self ? `You will no longer see ${pet.name}.` : `${m.member_name ?? m.member_email ?? "This person"} will no longer see ${pet.name}.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: self ? "Leave" : "Remove",
        style: "destructive",
        onPress: async () => {
          const { error: failure } = await supabase.rpc("remove_pet_member", { p_pet_id: id, p_user_id: m.member_id });
          if (failure) return setError(failure.message);
          if (self) await refresh();
          else await reload();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>Sharing {pet.name}</Text>
      <Text style={[styles.muted, { marginBottom: 12 }]}>People with access can see {pet.name}’s profile and log care, goals and appointments. Only the owner can delete the pet.</Text>

      {members.map((m) => (
        <View key={m.member_id} style={styles.card}>
          <Text style={{ fontWeight: "600" }}>
            {m.member_name ?? m.member_email ?? "Unknown"}
            {m.member_id === me ? " (you)" : ""}
          </Text>
          <Text style={styles.muted}>
            {[m.member_role === "owner" ? "Owner" : m.member_role === "vet" ? "Vet" : "Caretaker", m.member_name ? m.member_email : null].filter(Boolean).join(" · ")}
          </Text>
          {m.member_role !== "owner" && (isOwner || m.member_id === me) ? (
            <View style={{ alignItems: "flex-start" }}>
              <Button title={m.member_id === me ? "Leave" : "Remove"} secondary onPress={() => remove(m)} />
            </View>
          ) : null}
        </View>
      ))}

      {isOwner ? (
        <View>
          <Text style={styles.h2}>Add someone</Text>
          <Field label="Their email (they must have signed in to miji once)" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
          <Text style={styles.label}>They are a…</Text>
          <ChoiceChips options={ROLES} value={role} onChange={setRole} />
          <Button title={busy ? "Adding…" : "Share"} disabled={busy} onPress={add} />
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Text style={[styles.muted, { marginTop: 12 }]}>Reminders are set on each person’s own phone, and they are not notified when you share.</Text>
    </ScrollView>
  );
}
