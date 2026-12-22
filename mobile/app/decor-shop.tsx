import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView } from "react-native";

import { Text, View } from "@/components/Themed";
import { ITEM_IMAGES, ITEM_THUMBNAILS } from "@/src/features/room/art";
import { CATEGORIES, itemState, visibleItems, type ShopItem, type Slot } from "@/src/features/room/logic";
import { useRoom } from "@/src/features/room/RoomProvider";
import { ROOM_COLORS } from "@/src/features/room/theme";
import { ChoiceChips, ErrorText, styles } from "@/src/ui";

const { ink, cream, green, softBorder, equipped: equippedColor } = ROOM_COLORS;

function ShopButton({ label, onPress, disabled, muted, wide, accessibilityLabel }: { label: string; onPress: () => void; disabled?: boolean; muted?: boolean; wide?: boolean; accessibilityLabel: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[{ minHeight: 36, borderRadius: 8, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", backgroundColor: muted ? equippedColor : green }, wide && { alignSelf: "stretch" }, disabled && { opacity: 0.5 }]}>
      <Text style={{ color: muted ? ink : "#fff", fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
}

/** Bottom sheet over the room, styled like the "DECOR SHOP" bar that opens it. */
export default function DecorShop() {
  const { slot } = useLocalSearchParams<{ slot?: string }>();
  const { pet, shop, owned, equippedIds, error, act } = useRoom();
  const [category, setCategory] = useState<Slot | null>(CATEGORIES.some((c) => c.slot === slot) ? (slot as Slot) : null);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);

  const press = async (item: ShopItem) => {
    setWorking(true);
    const result = await act(item);
    setWorking(false);
    if (result.message) setMessage(result.message);
  };

  return (
    <ScrollView style={{ backgroundColor: cream }} contentContainerStyle={[styles.content, { backgroundColor: cream }]}>
      <Text style={{ color: ink, fontSize: 18, fontWeight: "800", textAlign: "center", marginTop: 8, marginBottom: 4 }}>🏪 DECOR SHOP</Text>
      <Text style={{ color: ink, opacity: 0.7, textAlign: "center", marginBottom: 12 }}>
        {pet ? `Decorate ${pet.name}’s room. ` : ""}Coins are shared across your pets.
      </Text>
      <ErrorText>{error}</ErrorText>
      <ChoiceChips
        textColor={ink}
        options={CATEGORIES.map((c) => ({ key: c.label, label: c.label }))}
        value={CATEGORIES.find((c) => c.slot === category)?.label ?? "All"}
        onChange={(label) => setCategory(CATEGORIES.find((c) => c.label === label)?.slot ?? null)}
      />
      {message ? (
        <Text accessibilityRole="alert" style={{ color: ink, fontWeight: "600", marginBottom: 8 }}>
          {message}
        </Text>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, backgroundColor: "transparent" }}>
        {visibleItems(shop, category).map((item) => {
          const state = itemState(item, owned, equippedIds);
          const key = item.image_key ?? item.id;
          const art = ITEM_THUMBNAILS[key] ?? ITEM_IMAGES[key];
          return (
            <View key={item.id} style={{ width: "48%", backgroundColor: cream, borderColor: softBorder, borderWidth: 2, borderRadius: 14, padding: 10 }}>
              <Text numberOfLines={1} style={{ color: ink, fontWeight: "700" }}>
                {item.name}
              </Text>
              {/* Picture slot: fixed size, so cards line up whether or not the drawing exists yet. */}
              <View style={{ height: 96, marginVertical: 6, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" }}>
                {art ? <Image source={art} resizeMode="contain" style={{ width: "100%", height: "100%" }} /> : null}
              </View>
              {state === "locked" ? (
                <View style={[styles.row, { justifyContent: "space-between", backgroundColor: "transparent" }]}>
                  <Text style={{ color: ink, fontWeight: "700" }}>🪙 {item.price}</Text>
                  <ShopButton label="BUY" disabled={working} onPress={() => press(item)} accessibilityLabel={`Buy ${item.name} for ${item.price} coins`} />
                </View>
              ) : state === "equipped" ? (
                <ShopButton label="IN ROOM" muted wide disabled={working} onPress={() => press(item)} accessibilityLabel={`${item.name} is in the room. Remove it`} />
              ) : (
                <ShopButton label="PLACE" wide disabled={working} onPress={() => press(item)} accessibilityLabel={`Place ${item.name} in the room`} />
              )}
            </View>
          );
        })}
      </View>
      {shop.length === 0 && !error ? <Text style={{ color: ink, opacity: 0.65 }}>The shop is empty. Make sure migration 006 has been run.</Text> : null}
    </ScrollView>
  );
}
