// Pure rules for the pet room + coin shop (no React, no network).

/** Saved in the database. "cushion" is the pet's bed or chair. */
export type Slot = "cushion" | "rug" | "plant" | "lamp" | "table" | "basket" | "wall";

export type ShopItem = {
  id: string;
  name: string;
  slot: Slot;
  price: number;
  sort: number;
  /** Name of its drawing or picture. null = same as the id. */
  image_key: string | null;
};

/** Everything the pet's room starts with, one per slot. Free, always owned, and shown whenever nothing else is in that slot. */
export const STARTERS: Record<Slot, { id: string; name: string }> = {
  cushion: { id: "cream-sofa", name: "Cream sofa" },
  rug: { id: "green-check-rug", name: "Green check rug" },
  plant: { id: "tulip-vase", name: "Tulip vase" },
  lamp: { id: "floor-lamp", name: "Floor lamp" },
  table: { id: "round-table", name: "Round table" },
  basket: { id: "woven-basket", name: "Woven basket" },
  wall: { id: "pet-picture", name: "Pet picture" },
};

/** The tabs of the Customize sheet, in order. */
export const CATEGORIES: { slot: Slot; label: string }[] = [
  { slot: "cushion", label: "Beds" },
  { slot: "rug", label: "Rugs" },
  { slot: "plant", label: "Plants" },
  { slot: "lamp", label: "Lamps" },
  { slot: "table", label: "Tables" },
  { slot: "basket", label: "Baskets" },
  { slot: "wall", label: "Wall" },
];

export type ItemState = "locked" | "owned" | "equipped";
export type ItemAction = "buy" | "equip" | "unequip";

/** locked = not bought yet, owned = bought but not in this pet's room, equipped = in this pet's room. */
export function itemState(item: ShopItem, owned: ReadonlySet<string>, equippedIds: ReadonlySet<string>): ItemState {
  if (!owned.has(item.id)) return "locked";
  return equippedIds.has(item.id) ? "equipped" : "owned";
}

export const actionFor = (state: ItemState): ItemAction => (state === "locked" ? "buy" : state === "owned" ? "equip" : "unequip");

export const canAfford = (coins: number, price: number): boolean => coins >= price;

export function visibleItems(items: ShopItem[], slot: Slot): ShopItem[] {
  return items.filter((i) => i.slot === slot).sort((a, b) => a.sort - b.sort);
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

/** The button at the bottom of the Customize sheet. */
export function footerFor(preview: ShopItem | null, coins: number): { kind: "done" | "buy" | "short"; label: string } {
  if (!preview) return { kind: "done", label: "Done" };
  if (canAfford(coins, preview.price)) return { kind: "buy", label: `Unlock for ${preview.price} coins` };
  const missing = preview.price - coins;
  return { kind: "short", label: `You need ${missing} more ${missing === 1 ? "coin" : "coins"}` };
}

// ---------- Nook layout (design-templates/nook-canvas-guide.png) ----------

/** The nook is a square of this many units. Every drawing uses the same units. */
export const CANVAS = 1290;
/** Where the wall meets the floor. */
export const FLOOR_Y = 900;

export type Box = { x: number; y: number; width: number; height: number };

export const SLOT_BOXES: Record<Slot, Box> = {
  wall: { x: 472, y: 112, width: 246, height: 246 },
  lamp: { x: 934, y: 62, width: 300, height: 1000 },
  table: { x: 116, y: 642, width: 312, height: 420 },
  plant: { x: 154, y: 344, width: 236, height: 350 }, // stands on the table: every table has its top at the same height
  rug: { x: 252, y: 976, width: 916, height: 286 },
  cushion: { x: 367, y: 482, width: 696, height: 646 },
  basket: { x: 62, y: 872, width: 286, height: 306 },
};

/** Drawing order, back to front. The pet comes right after its bed. */
export const LAYERS: Slot[] = ["wall", "lamp", "table", "plant", "rug", "cushion", "basket"];

export const PET_BOX = { width: 420, height: 380, base: 350 };
const FLOOR_BEDS = ["sage-cushion", "sunny-cushion"];
/** Puts the pet's paws on the seat of the bed that is in the room: a sofa seat is higher than a floor cushion. */
export function petBoxOn(bedId: string): Box {
  const seat = FLOOR_BEDS.includes(bedId) ? 1030 : 990;
  return { x: 505, y: seat - PET_BOX.base, width: PET_BOX.width, height: PET_BOX.height };
}

/** Height of the Customize sheet, as a part of the screen. */
export const SHEET_FRACTION = 0.5;
/** The height it can be dragged up to, for browsing more items. */
export const SHEET_TALL_FRACTION = 0.93;

/** Where the nook sits: in the middle of the screen, or scaled down between the header and the open sheet. */
export function nookFrames({ width, windowHeight, screenHeight, top }: { width: number; windowHeight: number; screenHeight: number; top: number }) {
  const button = 80;
  const size = Math.min(width, screenHeight - top - button);
  const restingTop = top + Math.max(0, (screenHeight - button - top - size) / 2);
  const room = windowHeight * (1 - SHEET_FRACTION) - top - 8;
  return { size, resting: { top: restingTop }, raised: { top, scale: Math.min(1, room / size) } };
}
