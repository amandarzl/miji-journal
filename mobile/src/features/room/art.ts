// YOUR OWN PICTURES. The app draws everything itself (NookArt.tsx, PetFigure.tsx); a picture added here replaces that drawing.
import type { ImageSourcePropType } from "react-native";

import type { ShapeKey } from "./look";

type Img = ImageSourcePropType | null;

/** Replaces the wall and floor. */
// e.g. require("@/assets/room/background.png")
export const ROOM_BACKGROUND: Img = null;

/**
 * The virtual pet, one entry per shape in look.ts. A shape without pictures uses the drawing.
 * Export three see-through PNGs per shape, all on the same 1260 x 1140 canvas so they line up (these pets do not blink or wag):
 *   body:     the whole pet filled with solid white. The app paints it in the fur colour.
 *   markings: only the patches (chest, paws, muzzle...) in solid white. The app paints them too. Optional.
 *   lines:    outline, eyes, nose and any shading, in their final colours. Always on top, never recoloured.
 */
// e.g. { "dog-floppy": { body: require("@/assets/room/dog-floppy-body.png"), markings: require("@/assets/room/dog-floppy-markings.png"), lines: require("@/assets/room/dog-floppy-lines.png") } }
export const PET_ART: Partial<Record<ShapeKey, { body: ImageSourcePropType; markings?: ImageSourcePropType; lines: ImageSourcePropType }>> = {};

/**
 * Picture of each shop item, keyed by shop_items.image_key (or the item id when image_key is null).
 * The free items every room starts with work the same way; their ids are in STARTERS in logic.ts.
 * Used in the room and in the item's card. Fill the whole box of the slot (SLOT_BOXES in logic.ts), with the item standing at the bottom.
 */
// e.g. { "sage-cushion": require("@/assets/room/sage-cushion.png"), "cloudy-rug": require("@/assets/room/cloudy-rug.png") }
export const ITEM_IMAGES: Record<string, ImageSourcePropType> = {};

/** Optional smaller / cropped picture just for the shop card. Falls back to ITEM_IMAGES when an item is not listed here. */
export const ITEM_THUMBNAILS: Record<string, ImageSourcePropType> = {};
