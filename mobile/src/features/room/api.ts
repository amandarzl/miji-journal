import { supabase } from "@/src/lib/supabase";

import type { ShopItem, Slot } from "./logic";

export async function fetchShop(): Promise<ShopItem[]> {
  const { data, error } = await supabase.from("shop_items").select("id, name, slot, price, sort, image_key").order("sort");
  if (error) throw new Error(error.message);
  return (data ?? []) as ShopItem[];
}

/** Item ids the pet owns. */
export async function fetchOwned(petId: string): Promise<string[]> {
  const { data, error } = await supabase.from("pet_owned_items").select("item_id").eq("pet_id", petId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.item_id as string);
}

export async function fetchRoom(petId: string): Promise<{ slot: string; item_id: string }[]> {
  const { data, error } = await supabase.from("pet_room_items").select("slot, item_id").eq("pet_id", petId);
  if (error) throw new Error(error.message);
  return (data ?? []) as { slot: string; item_id: string }[];
}

// The three actions go through database functions only; they check coins and ownership on the server.
// They return an error message to show the user, or null on success.
export async function buyItem(petId: string, itemId: string): Promise<string | null> {
  const { error } = await supabase.rpc("buy_item", { p_pet_id: petId, p_item_id: itemId });
  return error ? error.message : null;
}

export async function equipItem(petId: string, itemId: string): Promise<string | null> {
  const { error } = await supabase.rpc("equip_item", { p_pet_id: petId, p_item_id: itemId });
  return error ? error.message : null;
}

export async function unequipItem(petId: string, slot: Slot): Promise<string | null> {
  const { error } = await supabase.rpc("unequip_item", { p_pet_id: petId, p_slot: slot });
  return error ? error.message : null;
}
