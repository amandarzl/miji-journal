// PLACEHOLDERS FOR THE ARTWORK. Nothing here is drawn on screen until you fill it in.
// Leave a value null / empty and that piece is simply not shown.
import type { ImageSourcePropType } from "react-native";

type Img = ImageSourcePropType | null;

/** The whole room behind the pet (wall, floor, window, furniture). */
// e.g. require("@/assets/room/background.png")
export const ROOM_BACKGROUND: Img = null;

/** The pet's picture. Keyed by lower-case species ("dog", "cat", ...); "default" is used for any other species. null = emoji. */
// e.g. { dog: require("@/assets/room/pet-dog.png"), default: require("@/assets/room/pet-default.png") }
export const PET_IMAGES: Partial<Record<string, ImageSourcePropType>> = {};

/**
 * Decor every pet starts with, one per spot. It is shown until the user places their own item in that spot,
 * and comes back if they remove it. Spots: "rug" | "cushion" | "plant" (positions: SLOT_POSITIONS in logic.ts).
 */
// e.g. { rug: require("@/assets/room/default-rug.png"), cushion: require("@/assets/room/default-bed.png") }
export const DEFAULT_DECOR: Partial<Record<"rug" | "cushion" | "plant", ImageSourcePropType>> = {};

/**
 * Picture of each shop item, keyed by shop_items.image_key (or the item id when image_key is null).
 * Used in two places: in the room once the user places the item, and in its Decor shop card (the square picture slot).
 * An item without a picture keeps an empty slot in its card, so the grid layout does not change.
 */
// e.g. { "sage-cushion": require("@/assets/room/sage-cushion.png"), "cloudy-rug": require("@/assets/room/cloudy-rug.png") }
export const ITEM_IMAGES: Record<string, ImageSourcePropType> = {};

/** Optional smaller / cropped picture just for the shop card. Falls back to ITEM_IMAGES when an item is not listed here. */
export const ITEM_THUMBNAILS: Record<string, ImageSourcePropType> = {};
