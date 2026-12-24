import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { ITEM_IMAGES, ITEM_THUMBNAILS } from "@/src/features/room/art";
import { CATEGORIES, actionLabel, itemState, visibleItems, type ShopItem, type Slot } from "@/src/features/room/logic";
import { useRoom } from "@/src/features/room/RoomProvider";
import { Icon } from "@/src/Icon";
import { C } from "@/src/theme";
import { ChoiceChips, ErrorText, styles } from "@/src/ui";

/** Bottom sheet over the room, opened by "Customize room". */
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
    <ScrollView style={{ backgroundColor: C.sheet }} contentContainerStyle={[styles.content, { paddingTop: 28 }]}>
      <Text style={[styles.h2, { marginTop: 0, marginBottom: 4 }]}>Customize room</Text>
      <Text style={[styles.muted, { marginBottom: 14 }]}>
        {pet ? `Decorate ${pet.name}’s room. ` : ""}Coins are shared across your pets.
      </Text>
      <ErrorText>{error}</ErrorText>
      <ChoiceChips
        options={CATEGORIES.map((c) => ({ key: c.label, label: c.label }))}
        value={CATEGORIES.find((c) => c.slot === category)?.label ?? "All"}
        onChange={(label) => setCategory(CATEGORIES.find((c) => c.label === label)?.slot ?? null)}
      />
      {message ? (
        <Text accessibilityRole="alert" style={{ color: C.greenText, fontWeight: "600", marginBottom: 12 }}>
          {message}
        </Text>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
        {visibleItems(shop, category).map((item) => {
          const state = itemState(item, owned, equippedIds);
          const key = item.image_key ?? item.id;
          const art = ITEM_THUMBNAILS[key] ?? ITEM_IMAGES[key];
          return (
            <View key={item.id} style={[look.item, state === "equipped" && { borderColor: "#6e936d", backgroundColor: "#eef4e9" }]}>
              {/* Picture slot: fixed size, so cards line up whether or not the drawing exists yet. */}
              <View style={look.picture}>{art ? <Image source={art} resizeMode="contain" style={{ width: "100%", height: "100%" }} /> : null}</View>
              <Text numberOfLines={1} style={{ marginTop: 10, fontWeight: "600", color: C.inkSoft }}>
                {item.name}
              </Text>
              <View style={[styles.row, { minHeight: 22, gap: 4, marginTop: 2 }]}>
                {state === "locked" ? <Icon name="coin" size={16} color="#765114" /> : null}
                <Text style={{ fontWeight: "700", color: state === "locked" ? "#765114" : C.muted }}>
                  {state === "locked" ? item.price : state === "equipped" ? "In room" : "Owned"}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={state === "locked" ? `Buy ${item.name} for ${item.price} coins` : `${actionLabel(state)} ${item.name}`}
                disabled={working}
                onPress={() => press(item)}
                style={[look.action, state === "equipped" && { backgroundColor: C.card }, working && { opacity: 0.5 }]}>
                <Text style={{ fontWeight: "700", color: state === "equipped" ? C.greenText : "#fff" }}>{actionLabel(state)}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {shop.length === 0 && !error ? <Text style={styles.muted}>The shop is empty. Make sure migration 006 has been run.</Text> : null}
    </ScrollView>
  );
}

const look = StyleSheet.create({
  item: { width: "48%", padding: 12, borderRadius: 22, borderWidth: 1, borderColor: "transparent", backgroundColor: C.card },
  picture: { height: 112, padding: 8, borderRadius: 16, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#f3efe6" },
  action: { minHeight: 44, marginTop: 8, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: C.green },
});
