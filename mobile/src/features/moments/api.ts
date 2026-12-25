// The Journal: notes with an optional title, words and photo, optionally in a collection.
// Photos live in the private Storage bucket "pet-moments":
//   pet-moments/<pet id>/<user id>/<unique>.jpg      (database rules: migrations/012 to 016)
// Videos (.mp4, or .mov from an iPhone) are kept with the photos.
// Voice notes are .m4a files in the same folders.
import { supabase } from "@/src/lib/supabase";

const BUCKET = "pet-moments";

export const MAX_PHOTOS = 4; // photos and videos together

/** Works on a stored path, a file on the phone and a signed link. */
export const isVideo = (uri: string) => /\.(mp4|mov)($|\?)/i.test(uri);

export type Moment = {
  id: string;
  pet_id: string;
  posted_by: string | null;
  path: string | null; // the first photo
  more_paths: string[]; // the others
  title: string | null;
  caption: string | null; // the note's words
  location: string | null;
  collection_id: string | null;
  parent_id: string | null; // set on entries added to a note later
  audio_path: string | null;
  audio_seconds: number | null;
  link: string | null;
  song: Song | null;
  created_at: string;
  urls: (string | null)[]; // signed links to the photos, in order, good for an hour
  audioUrl: string | null;
};

export type Song = { title: string; artist: string; url: string; art: string; preview: string };

/** A voice note being written: `path` once it is stored. */
export type NoteAudio = { path?: string; uri: string; seconds: number };

/** One photo of a note being written: `path` once it is stored, `uri` to show it (and to upload it while it has no path). */
export type NotePhoto = { path?: string; uri: string };

const COLUMNS = "id, pet_id, posted_by, path, more_paths, title, caption, location, collection_id, parent_id, audio_path, audio_seconds, link, song, created_at";
type Row = Omit<Moment, "urls" | "audioUrl">;
export const pathsOf = (m: { path: string | null; more_paths: string[] }) => (m.path ? [m.path, ...m.more_paths] : []);
/** Every stored file of a note: its photos and its voice note. */
const filesOf = (m: { path: string | null; more_paths: string[]; audio_path: string | null }) => [...pathsOf(m), ...(m.audio_path ? [m.audio_path] : [])];

/** Songs from Apple's free search. What is typed here is sent to Apple. */
export async function searchSongs(term: string): Promise<Song[]> {
  const response = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=20&term=${encodeURIComponent(term)}`);
  if (!response.ok) throw new Error("Music search is not available right now.");
  const { results } = (await response.json()) as { results: Record<string, string | undefined>[] };
  return results
    .filter((r) => r.trackName && r.trackViewUrl)
    .map((r) => ({ title: r.trackName!, artist: r.artistName ?? "", url: r.trackViewUrl!, art: r.artworkUrl100 ?? "", preview: r.previewUrl ?? "" }));
}

/** Add the signed links the private photos are shown through. */
async function withUrls(rows: Row[]): Promise<Moment[]> {
  const paths = rows.flatMap(filesOf);
  const urls = new Map<string | null, string>();
  if (paths.length) {
    const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (signed.error) throw new Error(signed.error.message);
    for (const s of signed.data) if (s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map((r) => ({ ...r, urls: pathsOf(r).map((path) => urls.get(path) ?? null), audioUrl: urls.get(r.audio_path) ?? null }));
}

export type Collection = { id: string; name: string };

/** The newest `limit` notes of a pet (of one collection when given), and how many there are in all. */
export async function fetchMoments(petId: string, limit: number, collectionId: string | null): Promise<{ moments: Moment[]; total: number }> {
  let query = supabase.from("pet_moments").select(COLUMNS, { count: "exact" }).eq("pet_id", petId).is("parent_id", null);
  if (collectionId) query = query.eq("collection_id", collectionId);
  const { data, error, count } = await query.order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  const rows = data as Row[];
  return { moments: await withUrls(rows), total: count ?? rows.length };
}

export async function fetchMoment(id: string): Promise<Moment | null> {
  const { data, error } = await supabase.from("pet_moments").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? (await withUrls([data as Row]))[0] : null;
}

/** How many entries were added to each of a pet's notes, by note id. */
export async function fetchEntryCounts(petId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase.from("pet_moments").select("parent_id").eq("pet_id", petId).not("parent_id", "is", null).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const row of data as { parent_id: string }[]) counts[row.parent_id] = (counts[row.parent_id] ?? 0) + 1;
  return counts;
}

/** The entries added to a note after it was written, oldest first. */
export async function fetchEntries(noteId: string): Promise<Moment[]> {
  const { data, error } = await supabase.from("pet_moments").select(COLUMNS).eq("parent_id", noteId).order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return withUrls(data as Row[]);
}

/** Rename a note or move it to a collection. Returns an error message, or null. */
export async function updateMoment(id: string, change: { title?: string | null; collection_id?: string | null }): Promise<string | null> {
  const { data, error } = await supabase.from("pet_moments").update(change).eq("id", id).select("id");
  if (error) return error.message;
  return data?.length ? null : "Only the person who wrote it can change this note.";
}

/** Upload the new photos, then add the note, or change `existing`. Returns an error message, or null. */
export async function saveMoment(input: {
  existing: Moment | null;
  petId: string;
  userId: string;
  photos: NotePhoto[];
  title: string;
  text: string;
  location: string;
  collectionId: string | null;
  parentId?: string; // add an entry to this note
  audio: NoteAudio | null;
  song: Song | null;
  link: string;
  at?: string; // only when the writer picked a time
}): Promise<string | null> {
  const uploaded: string[] = [];
  const fail = async (message: string) => {
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded).catch(() => {});
    return message;
  };
  try {
    const paths: string[] = [];
    for (const photo of input.photos) {
      if (photo.path) {
        paths.push(photo.path);
        continue;
      }
      const body = await (await fetch(photo.uri)).arrayBuffer();
      const ext = isVideo(photo.uri) ? photo.uri.split(".").pop()!.toLowerCase() : "jpg";
      const path = `${input.petId}/${input.userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const contentType = ext === "mp4" ? "video/mp4" : ext === "mov" ? "video/quicktime" : "image/jpeg";
      const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType });
      if (error) return fail(error.message);
      uploaded.push(path);
      paths.push(path);
    }
    let audioPath = input.audio?.path ?? null;
    if (input.audio && !input.audio.path) {
      const body = await (await fetch(input.audio.uri)).arrayBuffer();
      const path = `${input.petId}/${input.userId}/${Date.now()}-voice.m4a`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: "audio/mp4" });
      if (error) return fail(error.message);
      uploaded.push(path);
      audioPath = path;
    }
    const row = {
      audio_path: audioPath,
      audio_seconds: input.audio ? Math.round(input.audio.seconds) : null,
      song: input.song,
      link: input.link || null,
      ...(input.at ? { created_at: input.at } : {}),
      path: paths[0] ?? null,
      more_paths: paths.slice(1),
      title: input.title.trim() || null,
      caption: input.text.trim() || null,
      location: input.location.trim() || null,
      collection_id: input.collectionId,
    };
    if (!input.existing) {
      const { error } = await supabase.from("pet_moments").insert({ pet_id: input.petId, ...(input.parentId ? { parent_id: input.parentId } : {}), ...row });
      return error ? fail(error.message) : null;
    }
    // select() so that a change the database refused (no rows) is not reported as done.
    const { data, error } = await supabase.from("pet_moments").update(row).eq("id", input.existing.id).select("id");
    if (error) return fail(error.message);
    if (!data?.length) return fail("Only the person who wrote it can change this note.");
    const dropped = filesOf(input.existing).filter((path) => !paths.includes(path) && path !== audioPath);
    if (dropped.length) await supabase.storage.from(BUCKET).remove(dropped).catch(() => {});
    return null;
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Could not save the note.");
  }
}

/** Put a cropped copy in place of one photo of a saved note. Only its writer can. */
export async function replacePhoto(m: Moment, index: number, uri: string, userId: string): Promise<void> {
  const failed = await saveMoment({
    existing: m,
    petId: m.pet_id,
    userId,
    photos: pathsOf(m).map((path, i) => (i === index ? { uri } : { path, uri: m.urls[i] ?? "" })),
    title: m.title ?? "",
    text: m.caption ?? "",
    location: m.location ?? "",
    collectionId: m.collection_id,
    audio: m.audio_path ? { path: m.audio_path, uri: m.audioUrl ?? "", seconds: m.audio_seconds ?? 0 } : null,
    song: m.song,
    link: m.link ?? "",
  });
  if (failed) throw new Error(failed);
}

export async function deleteMoment(moment: Moment): Promise<string | null> {
  // Deleting a note deletes its entries, so their photos have to go too.
  const entries = await supabase.from("pet_moments").select("path, more_paths, audio_path").eq("parent_id", moment.id);
  if (entries.error) return entries.error.message;
  const files = [moment, ...(entries.data as Pick<Moment, "path" | "more_paths" | "audio_path">[])].flatMap(filesOf);
  // select() so that a delete the database refused (no rows) is not reported as done.
  const { data, error } = await supabase.from("pet_moments").delete().eq("id", moment.id).select("id");
  if (error) return error.message;
  if (!data?.length) return "Only the person who wrote it or the pet’s owner can delete this.";
  if (files.length) await supabase.storage.from(BUCKET).remove(files).catch(() => {});
  return null;
}

export async function fetchCollections(petId: string): Promise<Collection[]> {
  const { data, error } = await supabase.from("pet_collections").select("id, name").eq("pet_id", petId).order("created_at");
  if (error) throw new Error(error.message);
  return data as Collection[];
}

export async function addCollection(petId: string, name: string): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.from("pet_collections").insert({ pet_id: petId, name: name.trim() }).select("id").single();
  if (error) return { error: error.code === "23505" ? "That collection already exists." : error.message };
  return { id: data.id as string };
}

/** The notes in it stay in the Journal. */
export async function deleteCollection(id: string): Promise<string | null> {
  const { error } = await supabase.from("pet_collections").delete().eq("id", id);
  return error?.message ?? null;
}

/** Delete the photo files of these pets, before the pets themselves are deleted. Best effort. */
export async function removeMomentFiles(petIds: string[]): Promise<void> {
  if (!petIds.length) return;
  try {
    // Each round asks for the next page of rows; the rows stay until the pet is deleted.
    for (let from = 0; ; from += 100) {
      const { data } = await supabase.from("pet_moments").select("path, more_paths, audio_path").in("pet_id", petIds).or("path.not.is.null,audio_path.not.is.null").order("id").range(from, from + 99);
      if (!data?.length) return;
      await supabase.storage.from(BUCKET).remove(data.flatMap((r) => filesOf(r as Moment)));
    }
  } catch {
    // ignore: the deletion should still go ahead
  }
}
