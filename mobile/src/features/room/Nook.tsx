import { memo } from "react";
import { Image, Pressable, View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";

import { ROOM_BACKGROUND } from "./art";
import { CANVAS, CATEGORIES, FLOOR_Y, LAYERS, PET_BOX, SLOT_BOXES, STARTERS, petBoxOn, type Box, type ShopItem, type Slot } from "./logic";
import type { Look } from "./look";
import { ItemArt } from "./NookArt";
import { P } from "./palette";
import { PetFigure } from "./PetFigure";

type Props = {
  size: number;
  /** Placed (or previewed) items. A slot without one shows its starter. */
  items: Partial<Record<Slot, ShopItem>>;
  look: Look;
  petName: string;
  animated: boolean;
  onPressSlot: (slot: Slot) => void;
  /** Left out when the user may not change the pet's look. */
  onPressPet?: () => void;
};

/** The nook: a square scene of `size`. Its wall and floor reach past the square so they fill the whole screen. */
export function Nook({ size, items, look, petName, animated, onPressSlot, onPressPet }: Props) {
  const unit = size / CANVAS;
  const place = (b: Box) => ({ position: "absolute", left: b.x * unit, top: b.y * unit, width: b.width * unit, height: b.height * unit }) as const;
  const petBox = petBoxOn((items.cushion ?? STARTERS.cushion).id);

  return (
    <View style={{ width: size, height: size }}>
      <Backdrop size={size} />
      {LAYERS.map((slot) => {
        const item = items[slot] ?? STARTERS[slot];
        return [
          <Pressable
            key={slot}
            accessibilityRole="button"
            accessibilityLabel={`${CATEGORIES.find((c) => c.slot === slot)?.label}: ${item.name}. Change`}
            onPress={() => onPressSlot(slot)}
            style={place(SLOT_BOXES[slot])}>
            <ItemArt item={item} slot={slot} />
          </Pressable>,
          slot === "cushion" ? (
            <Pressable
              key="pet"
              accessibilityRole={onPressPet ? "button" : "image"}
              accessibilityLabel={onPressPet ? `${petName}. Change how ${petName} looks` : petName}
              disabled={!onPressPet}
              onPress={onPressPet}
              style={place(petBox)}>
              <View style={{ position: "absolute", ...(look.shape === "furball" ? { left: "20%", width: "56%" } : { left: "10%", width: "84%" }), bottom: 16 * unit, height: 30 * unit, borderRadius: 999, backgroundColor: P.shadow, opacity: 0.16 }} />
              <PetFigure look={look} size={PET_BOX.width * unit} animated={animated} />
            </Pressable>
          ) : null,
        ];
      })}
    </View>
  );
}

const PLANKS = [0, 58, 126, 206, 300, 410, 540, 690, 860, 1050, 1270, 1520];
const FLOOR_DEPTH = 2200;

/** Cream wall with a soft light in the middle, and a wooden floor. */
const Backdrop = memo(function Backdrop({ size }: { size: number }) {
  if (ROOM_BACKGROUND) return <Image source={ROOM_BACKGROUND} resizeMode="cover" style={{ position: "absolute", width: size, height: size }} />;
  const unit = size / CANVAS;
  const wide = CANVAS * 3;
  return (
    <>
      <Svg width={size} height={size} viewBox={`0 0 ${CANVAS} ${CANVAS}`} style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id="wall-light" cx={645} cy={620} rx={640} ry={620} gradientUnits="userSpaceOnUse">
            <Stop offset="0.86" stopColor="#ffffff" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={645} cy={620} rx={640} ry={620} fill="url(#wall-light)" />
      </Svg>
      <View style={{ position: "absolute", left: -CANVAS * unit, top: FLOOR_Y * unit, width: wide * unit, height: FLOOR_DEPTH * unit, overflow: "hidden", backgroundColor: P.floor }}>
        {PLANKS.map((y, row) => {
          const height = (PLANKS[row + 1] ?? FLOOR_DEPTH) - y;
          return (
            <View key={y} style={{ position: "absolute", left: 0, right: 0, top: y * unit, height: height * unit, borderTopWidth: Math.max(1, 6 * unit), borderColor: P.plank }}>
              {Array.from({ length: 11 }, (_, i) => (
                <View
                  key={i}
                  style={{ position: "absolute", top: 0, bottom: 0, left: (i * 380 + ((row * 157) % 380)) * unit, width: Math.max(1, 5 * unit), backgroundColor: P.plank }}
                />
              ))}
            </View>
          );
        })}
      </View>
    </>
  );
});
