// Pure rules for the pet room + coin shop (no React, no network).

export type Slot = "cushion" | "rug" | "plant";

export type ShopItem = {
  id: string;
  name: string;
  slot: Slot;
  price: number;
  sort: number;
  /** Reserved for the user's own drawings. null = placeholder art. */
  image_key: string | null;
};

export const SLOTS: { slot: Slot; label: string }[] = [
  { slot: "rug", label: "Rug" },
  { slot: "cushion", label: "Cushion" },
  { slot: "plant", label: "Plant" },
];

export const CATEGORIES: { label: string; slot: Slot | null }[] = [
  { label: "All", slot: null },
  { label: "Cushions", slot: "cushion" },
  { label: "Rugs", slot: "rug" },
  { label: "Plants", slot: "plant" },
];

export type ItemState = "locked" | "owned" | "equipped";
export type ItemAction = "buy" | "equip" | "unequip";

/** locked = not bought yet, owned = bought but not in this pet's room, equipped = in this pet's room. */
export function itemState(item: ShopItem, owned: ReadonlySet<string>, equippedIds: ReadonlySet<string>): ItemState {
  if (!owned.has(item.id)) return "locked";
  return equippedIds.has(item.id) ? "equipped" : "owned";
}

export const actionFor = (state: ItemState): ItemAction => (state === "locked" ? "buy" : state === "owned" ? "equip" : "unequip");

export const actionLabel = (state: ItemState): string => (state === "locked" ? "Buy" : state === "owned" ? "Place" : "Remove");

export const canAfford = (coins: number, price: number): boolean => coins >= price;

export function visibleItems(items: ShopItem[], slot: Slot | null): ShopItem[] {
  return items.filter((i) => slot === null || i.slot === slot).sort((a, b) => a.sort - b.sort);
}

/** Map the pet's room rows to {slot -> item id}. One item per slot (the database enforces it too). */
export function equippedBySlot(rows: { slot: string; item_id: string }[]): Partial<Record<Slot, string>> {
  const result: Partial<Record<Slot, string>> = {};
  for (const row of rows) result[row.slot as Slot] = row.item_id;
  return result;
}

/** What the screen tells the user after an action succeeds. */
export function successMessage(action: ItemAction, itemName: string, petName: string): string {
  if (action === "buy") return `${itemName} added to ${petName}’s room.`;
  if (action === "equip") return `${itemName} is now in the room.`;
  return `${itemName} stored away.`;
}

/** Colours for the placeholder art, until the real drawings exist. */
const PLACEHOLDER_COLORS: Record<string, string> = {
  "sage-cushion": "#86a874",
  "sunny-cushion": "#e9ae54",
  "cloudy-rug": "#a9c3cb",
  monstera: "#5e8b69",
};
export const placeholderColor = (itemId: string): string => PLACEHOLDER_COLORS[itemId] ?? "#c9c9c9";

// ---------- Room screen layout ----------

export const speechFor = (placedCount: number): string => (placedCount > 0 ? "Cozy!" : "Let’s decorate!");

/** Placeholder pet picture until the real drawing exists. */
export function speciesEmoji(species: string): string {
  const s = species.trim().toLowerCase();
  if (/dog|puppy|canine/.test(s)) return "🐶";
  if (/cat|kitten|feline/.test(s)) return "🐱";
  if (/rabbit|bunny/.test(s)) return "🐰";
  if (/bird|parrot/.test(s)) return "🐦";
  if (/hamster|mouse|rat|guinea/.test(s)) return "🐹";
  return "🐾";
}

/** Where each decor spot sits in the scene, as percentages of the scene box. */
export const SLOT_POSITIONS: Record<Slot, { left: number; top: number; width: number; height: number }> = {
  rug: { left: 22, top: 70, width: 56, height: 16 },
  cushion: { left: 4, top: 56, width: 26, height: 18 },
  plant: { left: 72, top: 44, width: 24, height: 22 },
};
