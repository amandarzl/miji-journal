import { supabase } from "@/src/lib/supabase";

import { DEFAULT_GOALS, type CareCategory, type CareLog, type Goals } from "./logic";

/** How far back we load logs. Streaks longer than this read as this many days. */
export const HISTORY_DAYS = 120;

export async function fetchLogs(petId: string): Promise<CareLog[]> {
  const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("care_logs")
    .select("id, pet_id, category, amount, notes, logged_at")
    .eq("pet_id", petId)
    .gte("logged_at", since)
    .order("logged_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []) as CareLog[];
}

export async function addLog(input: {
  petId: string;
  category: CareCategory;
  amount: number | null;
  notes: string;
}): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("care_logs").insert({
    pet_id: input.petId,
    category: input.category,
    amount: input.amount,
    notes: input.notes.trim() || null,
    logged_by: auth.user?.id,
  });
  return error ? error.message : null;
}

export async function fetchLog(id: string): Promise<CareLog | null> {
  const { data, error } = await supabase.from("care_logs").select("id, pet_id, category, amount, notes, logged_at").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CareLog | null) ?? null;
}

/** Change the amount and note of an entry. The category and time stay as logged. Coins are only awarded when an entry is created. */
export async function updateLog(id: string, input: { amount: number | null; notes: string }): Promise<string | null> {
  const { data, error } = await supabase.from("care_logs").update({ amount: input.amount, notes: input.notes.trim() || null }).eq("id", id).select("id");
  if (error) return error.message;
  if (!data || data.length === 0) return "Only the person who logged this entry, or the pet’s owner, can change it.";
  return null;
}

export async function deleteLog(id: string): Promise<string | null> {
  const { error } = await supabase.from("care_logs").delete().eq("id", id);
  return error ? error.message : null;
}

export async function fetchGoals(petId: string): Promise<Goals> {
  const { data, error } = await supabase.from("pet_goals").select("*").eq("pet_id", petId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return DEFAULT_GOALS;
  return { activity: data.activity_minutes, meals: data.meals, sleep: data.sleep_minutes };
}

export async function saveGoals(petId: string, goals: Goals): Promise<string | null> {
  const { error } = await supabase.from("pet_goals").upsert({
    pet_id: petId,
    activity_minutes: goals.activity,
    meals: goals.meals,
    sleep_minutes: goals.sleep,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

/** The pet's own coins, shared by everyone who cares for it. */
export async function fetchCoinBalance(petId: string): Promise<number> {
  const { data, error } = await supabase.rpc("pet_coin_balance", { p_pet_id: petId });
  if (error) throw new Error(error.message);
  return (data as number) ?? 0;
}
