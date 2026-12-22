import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { ActivityIndicator, Image, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { DEFAULT_DECOR, ITEM_IMAGES, PET_IMAGES, ROOM_BACKGROUND } from "@/src/features/room/art";
import {
  SLOTS,
  SLOT_POSITIONS,
  type Slot,
} from "@/src/features/room/logic";
import { useRoom } from "@/src/features/room/RoomProvider";
import { PILL, ROOM_COLORS } from "@/src/features/room/theme";
import { usePets } from "@/src/features/pets/PetProvider";
import { Button, ErrorText, LoadError, styles } from "@/src/ui";

const INK = ROOM_COLORS.ink;

/** The room: placeholder shapes until the user's drawings are plugged into src/features/room/art.ts. */
export default function RoomTab() {
  const { pet, shop, equipped, coins, loading, error, reload } = useRoom();
  const insets = useSafeAreaInsets();
  const { error: petsError, retry } = usePets();

  // The shop sheet keeps this screen focused, but coming back from other tabs should refresh the coins.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Room</Text>
        <Text style={[styles.muted, { marginBottom: 12 }]}>Add a pet to decorate their room.</Text>
        <Button title="Add a pet" onPress={() => router.push("/pet-form")} />
      </View>
    );
  }
  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const openShop = (slot?: Slot) => router.push({ pathname: "/decor-shop", params: slot ? { slot } : {} });
  const petArt = PET_IMAGES[pet.species.trim().toLowerCase()] ?? PET_IMAGES.default;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, overflow: "hidden" }} accessibilityLabel={`${pet.name}’s room`}>
        {ROOM_BACKGROUND ? (
          <Image source={ROOM_BACKGROUND} resizeMode="cover" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, width: "100%", height: "100%" }} />
        ) : null}

        {/* Decor: the item the user placed, else the default for that spot. Tapping opens the shop on that category. */}
        {SLOTS.map(({ slot, label }) => {
          const item = shop.find((i) => i.id === equipped[slot]);
          const art = (item ? ITEM_IMAGES[item.image_key ?? item.id] : undefined) ?? DEFAULT_DECOR[slot];
          if (!art) return null;
          const p = SLOT_POSITIONS[slot];
          return (
            <Pressable
              key={slot}
              accessibilityRole="button"
              accessibilityLabel={item ? `${label}: ${item.name}. Change` : `${label}. Open the decor shop`}
              onPress={() => openShop(slot)}
              style={{ position: "absolute", left: `${p.left}%`, top: `${p.top}%`, width: `${p.width}%`, height: `${p.height}%` }}>
              <Image source={art} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
            </Pressable>
          );
        })}

        {/* The pet: only drawn once PET_IMAGES has a picture for it (see art.ts). */}
        {petArt ? (
          <View style={{ position: "absolute", left: "34%", top: "47%", width: "32%", alignItems: "center", backgroundColor: "transparent" }} pointerEvents="none">
            <Image source={petArt} resizeMode="contain" style={{ width: 140, height: 140 }} />
          </View>
        ) : null}

        {/* Top pills */}
        <View style={{ position: "absolute", top: insets.top + 8, left: 12, right: 12, backgroundColor: "transparent" }}>
          <View style={[styles.row, { justifyContent: "space-between", backgroundColor: "transparent" }]}>
            <View style={PILL}>
              <Text style={{ color: INK, fontWeight: "800" }}>🏠 {pet.name}’s Room 🐾</Text>
            </View>
            <View style={PILL} accessibilityLabel={`${coins} coins`}>
              <Text style={{ color: INK, fontWeight: "800" }}>🪙 {coins}</Text>
            </View>
          </View>
          {error ? <ErrorText>{error}</ErrorText> : null}
        </View>
      </View>

      {/* Decor shop bar */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the decor shop"
        onPress={() => openShop()}
        style={{ backgroundColor: ROOM_COLORS.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: ROOM_COLORS.border, borderWidth: 2, borderBottomWidth: 0, paddingTop: 8, paddingBottom: 14, alignItems: "center", marginTop: -20 }}>
        <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: ROOM_COLORS.grabber, marginBottom: 8 }} />
        <Text style={{ color: INK, fontSize: 18, fontWeight: "800" }}>🏪 DECOR SHOP</Text>
      </Pressable>
    </View>
  );
}
