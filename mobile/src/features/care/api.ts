import { supabase } from "@/src/lib/supabase";

import { DEFAULT_GOALS, type CareCategory, type CareLog, type Goals } from "./logic";

/** How far back we load logs for the lists on screen. */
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

/** When every log was made, however old: streaks need the whole history, not just the recent entries. */
export async function fetchLogTimes(petId: string): Promise<{ logged_at: string }[]> {
  const page = 1000; // the most rows one request returns
  const times: { logged_at: string }[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("care_logs")
      .select("logged_at")
      .eq("pet_id", petId)
      .order("logged_at", { ascending: false })
      .range(times.length, times.length + page - 1);
    if (error) throw new Error(error.message);
    times.push(...(data ?? []));
    if ((data?.length ?? 0) < page) return times;
  }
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

/** Change the amount and note of an entry. The category and time stay as logged. */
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
