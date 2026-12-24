import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "@/src/features/auth/AuthProvider";
import { supabase } from "@/src/lib/supabase";

export type Pet = {
  id: string;
  owner_id: string;
  name: string;
  species: string;
  gender?: string | null; // missing until migration 012 has been run
  breed: string | null;
  date_of_birth: string | null;
  weight_kg: number | null;
  medical_notes: string | null;
  diet: string | null;
  vet_name: string | null;
  insurance: string | null;
  rabies_status: string | null;
  rabies_date: string | null;
  temperament: string | null;
  avatar_url: string | null;
  // The virtual pet in the Room tab. Missing until migration 013 has been run.
  look_shape?: string | null;
  look_color?: string | null;
  look_markings?: string | null;
};

export type PetInput = {
  name: string;
  species: string;
  gender?: string | null;
  breed?: string | null;
  date_of_birth?: string | null;
  weight_kg?: number | null;
  medical_notes?: string | null;
  diet?: string | null;
  vet_name?: string | null;
  insurance?: string | null;
  rabies_status?: string | null;
  rabies_date?: string | null;
  temperament?: string | null;
  avatar_url?: string | null;
  look_shape?: string | null;
  look_color?: string | null;
  look_markings?: string | null;
};

type PetState = {
  pets: Pet[];
  pet: Pet | null; // currently selected
  loading: boolean;
  /** Why the pets could not be loaded (empty when fine). A failed load must not look like "no pets". */
  error: string;
  retry: () => Promise<void>;
  select: (id: string) => void;
  refresh: () => Promise<void>;
  addPet: (input: PetInput) => Promise<string | null>; // returns error message
  updatePet: (id: string, input: PetInput) => Promise<string | null>;
  /** Owner only. Also removes the pet's logs, appointments and room (database cascade). */
  deletePet: (id: string) => Promise<string | null>;
};

const PetContext = createContext<PetState | null>(null);

export function PetProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null); // whose pets are in `pets`
  const loading = loadedFor !== userId;
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!userId) return;
    const { data, error: failure } = await supabase.from("pets").select("*").order("created_at");
    if (failure) setError(failure.message);
    else {
      setPets((data ?? []) as Pet[]);
      setError("");
    }
    setLoadedFor(userId);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("pets")
      .select("*")
      .order("created_at")
      .then(({ data, error: failure }) => {
        if (cancelled) return;
        if (failure) setError(failure.message);
        else {
          setPets((data ?? []) as Pet[]);
          setError("");
        }
        setLoadedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Signed out => no pets, regardless of what was loaded earlier.
  const visiblePets = useMemo(() => (userId && loadedFor === userId ? pets : []), [userId, loadedFor, pets]);
  const pet = useMemo(() => visiblePets.find((p) => p.id === selectedId) ?? visiblePets[0] ?? null, [visiblePets, selectedId]);

  const addPet = useCallback(
    async (input: PetInput) => {
      if (!userId) return "Not signed in.";
      const { data, error } = await supabase
        .from("pets")
        .insert({ ...input, owner_id: userId })
        .select()
        .single();
      if (error) return error.message;
      await refresh();
      setSelectedId((data as Pet).id);
      return null;
    },
    [userId, refresh],
  );

  const updatePet = useCallback(
    async (id: string, input: PetInput) => {
      const { error } = await supabase.from("pets").update({ ...input, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) return error.message;
      await refresh();
      return null;
    },
    [refresh],
  );

  const deletePet = useCallback(
    async (id: string) => {
      const { data, error: failure } = await supabase.from("pets").delete().eq("id", id).select("id");
      if (failure) return failure.message;
      if (!data || data.length === 0) return "Only the owner can delete this pet."; // row-level security hides it from everyone else
      setSelectedId(null);
      await refresh();
      return null;
    },
    [refresh],
  );

  const value = useMemo(
    () => ({ pets: visiblePets, pet, loading: userId ? loading : false, error: userId ? error : "", retry: refresh, select: setSelectedId, refresh, addPet, updatePet, deletePet }),
    [visiblePets, pet, loading, error, userId, refresh, addPet, updatePet, deletePet],
  );
  return <PetContext.Provider value={value}>{children}</PetContext.Provider>;
}

export function usePets() {
  const ctx = useContext(PetContext);
  if (!ctx) throw new Error("usePets must be used inside PetProvider");
  return ctx;
}
