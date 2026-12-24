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
import { usePets } from "@/src/features/pets/PetProvider";
import { Icon } from "@/src/Icon";
import { C, SHADOW } from "@/src/theme";
import { CoinBadge, ErrorText, LoadError, NoPet, styles } from "@/src/ui";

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
    return <NoPet title="Room" message="Add a pet to decorate their room." onAdd={() => router.push("/pet-form")} />;
  }
  if (loading) return <ActivityIndicator color={C.green} style={{ marginTop: insets.top + 40 }} />;

  const openShop = (slot?: Slot) => router.push({ pathname: "/decor-shop", params: slot ? { slot } : {} });
  const placed = Object.values(equipped).filter(Boolean).length;
  const petArt = PET_IMAGES[pet.species.trim().toLowerCase()] ?? PET_IMAGES.default;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#f1ecdf" }} accessibilityLabel={`${pet.name}’s room`}>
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

        <View style={{ position: "absolute", top: insets.top + 12, left: 20, right: 20 }}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>Pet room</Text>
              <Text style={{ marginTop: 2, fontSize: 24, fontWeight: "700", letterSpacing: -0.6 }}>{pet.name}’s corner</Text>
            </View>
            <CoinBadge coins={coins} />
          </View>
          {error ? <ErrorText>{error}</ErrorText> : null}
        </View>

        <View style={{ position: "absolute", left: 20, right: 20, bottom: 16, alignItems: "center", gap: 8 }}>
          <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: "#fffaf0" }}>
            <Text style={{ fontWeight: "600", color: "#435b4c" }}>
              {placed} decor {placed === 1 ? "item" : "items"} placed
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityHint="Opens the decor shop" onPress={() => openShop()} style={[styles.button, styles.row, SHADOW.raised, { minHeight: 48, borderRadius: 24, paddingHorizontal: 20 }]}>
            <Icon name="sparkle" size={18} color="#fff" />
            <Text style={styles.buttonText}>Customize room</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
