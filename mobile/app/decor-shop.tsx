import { router, useNavigation, type NativeStackNavigationProp } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { CATEGORIES, SHEET_FRACTION, SHEET_TALL_FRACTION, STARTERS, footerFor, itemState, successMessage, visibleItems, type ShopItem, type Slot } from "@/src/features/room/logic";
import { lookFields, lookOf } from "@/src/features/room/look";
import { LookPicker } from "@/src/features/room/LookPicker";
import { ItemThumbnail } from "@/src/features/room/NookArt";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { usePets } from "@/src/features/pets/PetProvider";
import { useRoom, type SheetTab } from "@/src/features/room/RoomProvider";
import { Icon, type IconName } from "@/src/Icon";
import { C, SHEET } from "@/src/theme";
import { ErrorText } from "@/src/ui";

const TAB_ICONS: Record<SheetTab, IconName> = { pet: "pets", cushion: "room", rug: "rug", plant: "plant", lamp: "lamp", table: "table", basket: "basket", wall: "wall" };

type SheetNavigation = NativeStackNavigationProp<Record<string, object | undefined>>;

const TAB_HEIGHT = 60; // with the gap below it

/** Bottom sheet over the room, opened by "Customize" at half height; it can be dragged taller. Locked items and new looks are only tried on until the user confirms. */
export default function DecorShop() {
  const { pet, shop, owned, equipped, equippedIds, coins, error, act, preview, setPreview, tab: wantedTab, showTab } = useRoom();
  const { updatePet } = usePets();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const mine = pet !== null && pet.owner_id === session?.user.id; // only the owner can change the look
  const tab: SheetTab = wantedTab === "pet" && !mine ? "cushion" : wantedTab;
  const [note, setNote] = useState<{ ok: boolean; text: string; tab: SheetTab } | null>(null);
  const message = note?.tab === tab ? note : null; // a message belongs to the tab it came from
  const setMessage = (next: { ok: boolean; text: string } | null) => setNote(next && { ...next, tab });
  const [working, setWorking] = useState(false);

  // Android lays the sheet out at its tallest size and lets the rest hang below the screen, so at half height the content
  // is fitted to the part that shows. On iOS the sheet itself is resized.
  const navigation = useNavigation<SheetNavigation>();
  const [tall, setTall] = useState(false);
  const [fullHeight, setFullHeight] = useState(0);
  useEffect(() => navigation.addListener("sheetDetentChange", ({ data }) => {
    if (data.stable) setTall(data.index > 0);
  }), [navigation]);
  const shown = Platform.OS === "android" && !tall && fullHeight ? { height: (fullHeight * SHEET_FRACTION) / SHEET_TALL_FRACTION } : { flex: 1 };

  // Keep the chosen tab in view, also when it was chosen by tapping an item in the room.
  const rail = useRef<ScrollViewInstance>(null);
  const railY = Math.max(0, (CATEGORIES.findIndex((c) => c.slot === tab) + (mine ? 0 : -1)) * TAB_HEIGHT);
  useEffect(() => {
    rail.current?.scrollTo({ y: railY, animated: true });
  }, [railY]);

  // Whatever was only being tried on leaves the room when the sheet closes.
  useEffect(() => () => setPreview({}), [setPreview]);

  if (!pet) return null;

  /** Place or buy: the existing action decides from the item's state. */
  const run = async (item: ShopItem) => {
    setWorking(true);
    const result = await act(item);
    setWorking(false);
    if (result.ok) setPreview({});
    if (result.message) setMessage({ ok: result.ok, text: result.message });
  };

  const press = (item: ShopItem) => {
    const state = itemState(item, owned, equippedIds);
    setMessage(null);
    if (state === "locked") setPreview(preview.item?.id === item.id ? {} : { item });
    else {
      setPreview({});
      if (state === "owned") run(item);
    }
  };

  /** Going back to the free item means taking the current one out of the slot. */
  const pressStarter = (target: Slot) => {
    setMessage(null);
    setPreview({});
    const current = shop.find((i) => i.id === equipped[target]);
    if (!current) return;
    setWorking(true);
    act(current).then((result) => {
      setWorking(false);
      setMessage({ ok: result.ok, text: result.ok ? successMessage("equip", STARTERS[target].name, pet.name) : result.message });
    });
  };

  const saveLook = async () => {
    if (!preview.look) return;
    setWorking(true);
    const err = await updatePet(pet.id, { name: pet.name, species: pet.species, ...lookFields(preview.look) });
    setWorking(false);
    if (!err) setPreview({});
    setMessage({ ok: !err, text: err ?? `${pet.name}’s new look is saved.` });
  };

  const footer = preview.look ? { kind: "look" as const, label: "Save look" } : footerFor(preview.item ?? null, coins);
  const pressFooter = () => {
    if (footer.kind === "done") router.back();
    else if (footer.kind === "look") saveLook();
    else if (preview.item) run(preview.item);
  };

  return (
    // collapsable={false} keeps the lists inside this view. Without it, iOS can find the item list directly in the sheet and
    // move it to the top left corner at full size, over the margins.
    <View collapsable={false} style={look.sheet} onLayout={(e) => setFullHeight(e.nativeEvent.layout.height)}>
      <View style={shown}>
        <View style={look.grabber} />
        <View style={look.columns}>
          <ScrollView key={tab} style={{ flex: 1 }} contentContainerStyle={look.content} showsVerticalScrollIndicator={false}>
            {error ? <ErrorText>{error}</ErrorText> : null}
            {tab === "pet" ? (
              <LookPicker compact species={pet.species} value={preview.look ?? lookOf(pet)} onChange={(next) => {
                setMessage(null);
                setPreview({ look: next });
              }} />
            ) : (
              <View style={look.grid}>
                <ItemCard item={STARTERS[tab]} state={equipped[tab] ? "owned" : "equipped"} disabled={working} onPress={() => pressStarter(tab)} />
                {visibleItems(shop, tab).map((item) => {
                  const state = itemState(item, owned, equippedIds);
                  return <ItemCard key={item.id} item={item} price={item.price} state={state} trying={preview.item?.id === item.id} disabled={working} onPress={() => press(item)} />;
                })}
              </View>
            )}
          </ScrollView>

          <ScrollView ref={rail} onContentSizeChange={() => rail.current?.scrollTo({ y: railY, animated: false })} style={look.rail} contentContainerStyle={look.railContent} showsVerticalScrollIndicator={false}>
            {[...(mine ? [{ slot: "pet" as const, label: "My pet" }] : []), ...CATEGORIES].map((c) => {
              const selected = c.slot === tab;
              return (
                <Pressable
                  key={c.slot}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={c.label}
                  onPress={() => showTab(c.slot)}
                  style={[look.tab, selected && { backgroundColor: SHEET.card }]}>
                  <Icon name={TAB_ICONS[c.slot]} size={24} color={selected ? SHEET.accent : C.muted} />
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: selected ? SHEET.accent : C.muted }}>
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={[look.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {message ? (
            <Text accessibilityRole="alert" numberOfLines={2} style={{ marginBottom: 8, textAlign: "center", fontSize: 14, fontWeight: "600", color: message.ok ? SHEET.accent : C.danger }}>
              {message.text}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: working || footer.kind === "short" }}
            disabled={working || footer.kind === "short"}
            onPress={pressFooter}
            style={[look.button, footer.kind === "short" && { backgroundColor: SHEET.card }, working && { opacity: 0.5 }]}>
            {footer.kind === "buy" ? <Icon name="coin" size={20} color={C.coin} /> : null}
            <Text style={{ fontSize: 16, fontWeight: "700", color: footer.kind === "short" ? C.muted : "#fff" }}>{footer.label}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

type CardProps = { item: { id: string; name: string; image_key?: string | null }; price?: number; state: "locked" | "owned" | "equipped"; trying?: boolean; disabled: boolean; onPress: () => void };

function ItemCard({ item, price, state, trying = false, disabled, onPress }: CardProps) {
  const status = state === "equipped" ? "In room" : state === "owned" ? "Owned" : String(price);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: state === "equipped" || trying, disabled }}
      accessibilityLabel={state === "locked" ? `${item.name}, ${price} coins. ${trying ? "Stop trying it" : "Try it in the room"}` : `${item.name}, ${status}`}
      disabled={disabled}
      onPress={onPress}
      style={{ width: "48%" }}>
      <View style={[look.picture, state === "equipped" && { borderColor: SHEET.accent }, trying && { borderColor: SHEET.accent, borderStyle: "dashed" }]}>
        <View style={look.art}>
          <ItemThumbnail item={item} />
        </View>
        {state !== "owned" ? (
          <View style={look.badge}>
            <Icon name={state === "equipped" ? "inRoom" : "lock"} size={20} color={SHEET.accent} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={{ marginTop: 8, textAlign: "center", fontSize: 15, fontWeight: "600", color: C.ink }}>
        {item.name}
      </Text>
      <View style={look.status}>
        {state === "locked" ? <Icon name="coin" size={15} color={C.coinInk} /> : null}
        <Text style={{ fontSize: 14, fontWeight: state === "equipped" ? "700" : "500", color: state === "equipped" ? SHEET.accent : state === "locked" ? C.coinInk : C.muted }}>{status}</Text>
      </View>
    </Pressable>
  );
}

const look = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: SHEET.bg },
  grabber: { alignSelf: "center", width: 40, height: 5, marginTop: 9, marginBottom: 12, borderRadius: 3, backgroundColor: SHEET.grabber },
  columns: { flex: 1, flexDirection: "row", paddingLeft: 12, paddingRight: 8, gap: 10 },
  content: { paddingBottom: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14 },
  picture: { width: "100%", aspectRatio: 1, borderRadius: 20, borderWidth: 2.5, borderColor: "transparent", backgroundColor: SHEET.card, alignItems: "center", justifyContent: "center" },
  art: { width: "76%", height: "76%" },
  badge: { position: "absolute", top: 9, left: 9 },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 1, minHeight: 20 },
  rail: { flexGrow: 0, width: 66 },
  railContent: { gap: 4, paddingBottom: 16 },
  tab: { height: TAB_HEIGHT - 4, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 16 },
  footer: { paddingTop: 10, paddingHorizontal: 16, alignItems: "center", borderTopWidth: 1, borderTopColor: SHEET.line, backgroundColor: SHEET.bg },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minWidth: 190, minHeight: 46, paddingHorizontal: 24, borderRadius: 23, backgroundColor: C.green },
});
