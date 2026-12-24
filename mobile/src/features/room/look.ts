// The virtual pet's look: a body shape plus two colours. Breeds are not drawn, so mixed breeds work too.

export type PetKind = "dog" | "cat" | "other";
export type Look = { shape: string; color: string; markings: string };

export const KIND_OPTIONS: { key: PetKind; label: string }[] = [
  { key: "dog", label: "Dog" },
  { key: "cat", label: "Cat" },
  { key: "other", label: "Other" },
];

/** The first shape of each kind is its default. The keys are saved in the database: do not rename them. */
export const SHAPES = [
  { key: "dog-floppy", kind: "dog", label: "Floppy ears" },
  { key: "dog-pointy", kind: "dog", label: "Pointy ears" },
  { key: "dog-fluffy", kind: "dog", label: "Fluffy" },
  { key: "dog-short", kind: "dog", label: "Short legs" },
  { key: "cat-short", kind: "cat", label: "Short hair" },
  { key: "cat-long", kind: "cat", label: "Long hair" },
  { key: "furball", kind: "other", label: "Fur ball" },
] as const satisfies readonly { key: string; kind: PetKind; label: string }[];

export type ShapeKey = (typeof SHAPES)[number]["key"];

/** The keys are saved in the database: change a hex value freely, but do not rename a key. */
export const COLORS: { key: string; label: string; hex: string }[] = [
  { key: "white", label: "White", hex: "#fbf8f2" },
  { key: "cream", label: "Cream", hex: "#f1dfbf" },
  { key: "golden", label: "Golden", hex: "#e2b265" },
  { key: "ginger", label: "Ginger", hex: "#d98a4b" },
  { key: "brown", label: "Brown", hex: "#a3724c" },
  { key: "chocolate", label: "Chocolate", hex: "#73503d" },
  { key: "gray", label: "Gray", hex: "#a5a9ad" },
  { key: "black", label: "Black", hex: "#55514f" },
];

export const NO_MARKINGS = "none";

/** Species used to be free text, so older pets may say "Puppy" or "Kitten". */
export function kindOf(species: string): PetKind {
  const s = species.trim().toLowerCase();
  if (/\b(dogs?|pupp(y|ies)|canine)\b/.test(s)) return "dog";
  if (/\b(cats?|kittens?|feline)\b/.test(s)) return "cat";
  return "other";
}

/** Dogs and cats get their own shapes; for any other animal, every shape is offered. */
export const shapesFor = (kind: PetKind) => (kind === "other" ? [...SHAPES].reverse() : SHAPES.filter((s) => s.kind === kind));

export const hexOf = (key: string): string | null => COLORS.find((c) => c.key === key)?.hex ?? null;

type PetLookFields = { species: string; look_shape?: string | null; look_color?: string | null; look_markings?: string | null };

/** The saved look, with a default for anything not chosen, unknown, or left over from another species. */
export function lookOf(pet: PetLookFields): Look & { shape: ShapeKey } {
  const shapes = shapesFor(kindOf(pet.species));
  return {
    shape: (shapes.find((s) => s.key === pet.look_shape) ?? shapes[0]).key,
    color: pet.look_color && hexOf(pet.look_color) ? pet.look_color : "golden",
    markings: pet.look_markings && (pet.look_markings === NO_MARKINGS || hexOf(pet.look_markings)) ? pet.look_markings : "white",
  };
}

export const lookFields = (look: Look) => ({ look_shape: look.shape, look_color: look.color, look_markings: look.markings });
