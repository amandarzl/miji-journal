import { router, useFocusEffect, useIsFocused, usePathname } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { CATEGORIES, nookFrames, type ShopItem, type Slot } from "@/src/features/room/logic";
import { lookOf } from "@/src/features/room/look";
import { Nook } from "@/src/features/room/Nook";
import { P } from "@/src/features/room/palette";
import { useRoom, type SheetTab } from "@/src/features/room/RoomProvider";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { usePets } from "@/src/features/pets/PetProvider";
import { Icon } from "@/src/Icon";
import { C, SHADOW } from "@/src/theme";
import { CoinBadge, ErrorText, LoadError, NoPet, styles } from "@/src/ui";

const HEADER_HEIGHT = 64;

/** The pet's nook. It moves up and shrinks while the Customize sheet is open, so the pet stays in view. */
export default function RoomTab() {
  const { pet, shop, equipped, coins, loading, error, reload, preview, showTab } = useRoom();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const { error: petsError, retry } = usePets();
  const phone = useWindowDimensions();
  const focused = useIsFocused();
  const sheetOpen = usePathname() === "/decor-shop";
  const [height, setHeight] = useState(0); // of this screen, without the tab bar

  // The shop sheet keeps this screen focused, but coming back from other tabs should refresh the coins.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const { size, resting, raised } = nookFrames({ width: phone.width, windowHeight: phone.height, screenHeight: height || phone.height, top: insets.top + 12 + HEADER_HEIGHT });
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.set(withTiming(sheetOpen ? 1 : 0, { duration: 320, easing: Easing.out(Easing.cubic) }));
  }, [sheetOpen, lift]);
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateY: resting.top + (raised.top - resting.top) * lift.get() }, { scale: 1 + (raised.scale - 1) * lift.get() }],
  }));

  if (!pet && petsError) return <LoadError message={petsError} onRetry={retry} />;

  if (!pet) {
    return <NoPet title="Room" message="Add a pet to decorate their room." onAdd={() => router.push("/pet-form")} />;
  }
  if (loading) return <ActivityIndicator color={C.green} style={{ marginTop: insets.top + 40 }} />;

  // The room stays tappable behind the sheet: then only the tab changes. navigate, unlike push, never stacks a second sheet.
  const openShop = (tab: SheetTab) => {
    showTab(tab);
    if (!sheetOpen) router.navigate("/decor-shop");
  };
  const mine = pet.owner_id === session?.user.id; // only the owner can change the look

  const items: Partial<Record<Slot, ShopItem>> = {};
  for (const { slot } of CATEGORIES) {
    const item = preview.item?.slot === slot ? preview.item : shop.find((i) => i.id === equipped[slot]);
    if (item) items[slot] = item;
  }

  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: P.wall }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} accessibilityLabel={`${pet.name}’s room`}>
      <Animated.View style={[{ position: "absolute", top: 0, left: (phone.width - size) / 2, width: size, height: size, transformOrigin: "top" }, moving]}>
        <Nook size={size} items={items} look={preview.look ?? lookOf(pet)} petName={pet.name} animated={focused} onPressSlot={openShop} onPressPet={mine ? () => openShop("pet") : undefined} />
      </Animated.View>

      <View style={{ position: "absolute", top: insets.top + 12, left: 20, right: 20 }}>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>Pet room</Text>
            <Text numberOfLines={1} style={{ marginTop: 2, fontSize: 24, fontWeight: "700", letterSpacing: -0.6 }}>
              {pet.name}’s corner
            </Text>
          </View>
          <CoinBadge coins={coins} />
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </View>

      <View style={{ position: "absolute", left: 20, right: 20, bottom: 16, alignItems: "center" }}>
        <Pressable accessibilityRole="button" accessibilityHint="Change the pet’s look or the room’s decor" onPress={() => openShop("cushion")} style={[styles.button, styles.row, SHADOW.raised, { minHeight: 48, borderRadius: 24, paddingHorizontal: 20 }]}>
          <Icon name="sparkle" size={18} color="#fff" />
          <Text style={styles.buttonText}>Customize</Text>
        </Pressable>
      </View>
    </View>
  );
}
