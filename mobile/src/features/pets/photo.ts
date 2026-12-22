// Pet photos live in the Supabase Storage bucket "pet-assets", one file per pet inside the owner's own folder:
//   pet-assets/<user id>/<pet id>.jpg      (the database rule only lets you write inside your own folder)
import * as ImagePicker from "expo-image-picker";

import { supabase } from "@/src/lib/supabase";

const BUCKET = "pet-assets";
const pathFor = (userId: string, petId: string) => `${userId}/${petId}.jpg`;

export type PhotoResult = { ok: true; url: string } | { ok: false; canceled: boolean; error: string };

/** Let the user pick a photo, crop it square, upload it, and return its public URL (with a version so the app does not show the old picture). */
export async function pickAndUploadPetPhoto(userId: string, petId: string): Promise<PhotoResult> {
  try {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (picked.canceled || !picked.assets?.[0]) return { ok: false, canceled: true, error: "" };

    const body = await (await fetch(picked.assets[0].uri)).arrayBuffer();
    const path = pathFor(userId, petId);
    const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: "image/jpeg", upsert: true });
    if (error) return { ok: false, canceled: false, error: error.message };

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return { ok: true, url: `${data.publicUrl}?v=${Date.now()}` };
  } catch (e) {
    return { ok: false, canceled: false, error: e instanceof Error ? e.message : "Could not upload the photo." };
  }
}

/** Delete one pet's stored photo. Best effort: the pet row is what matters. */
export async function removePetPhotoFile(userId: string, petId: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([pathFor(userId, petId)]).catch(() => {});
}

/** Delete every photo this user stored (used before deleting the account). Best effort. */
export async function removeAllMyPhotos(userId: string): Promise<void> {
  try {
    const { data } = await supabase.storage.from(BUCKET).list(userId, { limit: 1000 });
    const files = (data ?? []).map((f) => `${userId}/${f.name}`);
    if (files.length) await supabase.storage.from(BUCKET).remove(files);
  } catch {
    // ignore: the account deletion should still go ahead
  }
}
