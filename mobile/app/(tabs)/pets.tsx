import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, BackHandler, Easing, Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { firstName } from "@/src/features/home/logic";
import { ageLabel, passportSubtitle, petDetailRows, traitsFrom } from "@/src/features/pets/logic";
import { PAPER, PetPassport, type PassportAction, type PassportTab } from "@/src/features/pets/PetPassport";
import { usePets, type Pet } from "@/src/features/pets/PetProvider";
import { pickAndUploadPetPhoto } from "@/src/features/pets/photo";
import { SwitchPetSheet } from "@/src/features/pets/SwitchPetSheet";
import { useProfile } from "@/src/features/profile/ProfileProvider";
import { formatWeight } from "@/src/features/settings/logic";
import { usePrefs } from "@/src/features/settings/prefs";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { Icon } from "@/src/Icon";
import { C } from "@/src/theme";
import { Button, IconTile, LoadError, NoPet, PageHeader, styles } from "@/src/ui";

/** "2022-03-01" -> "Mar 1, 2022" in the phone's own style; null when blank. */
const birthday = (date: string | null) => (date ? new Date(`${date}T12:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null);

export default function Pets() {
  const { pets, pet, error, retry } = usePets();

  if (pets.length === 0 && error) return <LoadError message={error} onRetry={retry} />;

  if (!pet) return <NoPet title="My pets" message="No pets yet." onAdd={() => router.push("/pet-form")} onSettings={() => router.push("/settings")} />;

  // The key starts each pet fresh: first tab, menu closed, no message.
  return <PetProfile key={pet.id} pet={pet} />;
}

function PetProfile({ pet }: { pet: Pet }) {
  const { deletePet, updatePet } = usePets();
  const { session } = useAuth();
  const { profile } = useProfile();
  const { prefs } = usePrefs();
  const [tab, setTab] = useState<PassportTab>("About");
  const [menu, setMenu] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [switching, setSwitching] = useState(false);
  // What the pet looked like when Edit was opened. Once the saved pet differs, the edit went through.
  const [beforeEdit, setBeforeEdit] = useState<string | null>(null);
  const saved = beforeEdit !== null && beforeEdit !== JSON.stringify(pet);

  // Android's back button closes the menu first; leaving the screen closes it too.
  useFocusEffect(
    useCallback(() => {
      if (!menu) return;
      const back = BackHandler.addEventListener("hardwareBackPress", () => {
        setMenu(false);
        return true;
      });
      return () => {
        back.remove();
        setMenu(false);
      };
    }, [menu]),
  );

  const confirmDelete = () =>
    Alert.alert(`Delete ${pet.name}’s profile?`, `This permanently deletes ${pet.name}’s profile, care entries, appointments and room. It can’t be undone. Your coins and the decor you bought stay.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete profile",
        style: "destructive",
        onPress: async () => {
          const err = await deletePet(pet.id);
          if (err) Alert.alert("Could not delete", err);
        },
      },
    ]);

  const mine = pet.owner_id === session?.user.id;
  const age = ageLabel(pet.date_of_birth);
  const traits = traitsFrom(pet.temperament);
  // Everything else is on the passport card or under Traits.
  const details = petDetailRows(pet, new Date(), prefs.weightUnit).filter((r) => !["Age", "Weight", "Temperament"].includes(r.label));
  const human = mine ? firstName(profile?.full_name) : ""; // on a shared pet the signed-in user is not the owner
  const rows = [
    { label: "Age", value: age ?? "Not recorded" },
    ...(human ? [{ label: "Human", value: human }] : []),
    { label: "Birthday", value: birthday(pet.date_of_birth) ?? "Not recorded" },
    { label: "Weight", value: pet.weight_kg != null ? formatWeight(pet.weight_kg, prefs.weightUnit) : "Not recorded" },
  ];
  const edit = () => {
    setBeforeEdit(JSON.stringify(pet));
    router.push({ pathname: "/pet-form", params: { id: pet.id } });
  };
  const addPhoto = async () => {
    if (!session) return;
    setPhotoBusy(true);
    const result = await pickAndUploadPetPhoto(session.user.id, pet.id);
    const err = result.ok
      ? await updatePet(pet.id, { name: pet.name, species: pet.species, avatar_url: result.url })
      : result.canceled ? null : result.error;
    setPhotoBusy(false);
    if (err) Alert.alert("Couldn’t add the photo", err);
  };
  const actions: PassportAction[] = [
    { label: "Edit profile", icon: "edit", onPress: edit },
    { label: mine ? "Give access" : "Who has access", icon: "share", onPress: () => router.push({ pathname: "/pet-members", params: { id: pet.id } }) },
    ...(mine ? [{ label: "Delete profile", icon: "trash" as const, danger: true, onPress: confirmDelete }] : []),
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <PageHeader eyebrow="My pets" title="Pet profile" action={<Button title="Switch pet" secondary onPress={() => setSwitching(true)} />} />

      {menu ? <Pressable accessibilityLabel="Close menu" onPress={() => setMenu(false)} style={look.backdrop} /> : null}
      <PetPassport
        pet={pet}
        subtitle={passportSubtitle(pet)}
        onAddPhoto={mine ? addPhoto : undefined}
        photoBusy={photoBusy}
        rows={rows}
        actions={actions}
        tab={tab}
        onTab={setTab}
        menu={menu}
        onMenu={setMenu}
      />
      {saved ? <SavedNotice onDone={() => setBeforeEdit(null)} /> : null}

      <View style={look.panel}>
        {tab === "About" ? (
          <>
            <Text style={look.panelTitle}>About {pet.name}</Text>
            <Text style={{ marginTop: 4, color: PAPER.soft }}>See {pet.name}’s care history and what’s coming up.</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <View style={{ flex: 1 }}>
                <Button title="Journal" secondary onPress={() => router.navigate("/journal")} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Calendar" secondary onPress={() => router.navigate("/calendar")} />
              </View>
            </View>
          </>
        ) : null}
        {tab === "Details" ? (
          <>
            <Text style={look.panelTitle}>Care details</Text>
            <View style={{ marginTop: 4 }}>
              {details.map((r, i) => (
                <View key={r.label} style={[look.detail, i > 0 && { borderTopWidth: 1, borderTopColor: PAPER.line }]}>
                  <Text style={{ width: 104, color: PAPER.soft }}>{r.label}</Text>
                  <Text style={{ flex: 1, fontWeight: "600", color: PAPER.ink }}>{r.value}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
        {tab === "Traits" ? (
          <>
            <Text style={look.panelTitle}>Personality traits</Text>
            {traits.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                {traits.map((t) => (
                  <View key={t} style={look.trait}>
                    <Text style={{ fontWeight: "600", color: "#584528" }}>{t}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <>
                <Text style={{ marginTop: 4, marginBottom: 12, color: PAPER.soft }}>No traits yet. Add a few to {pet.name}’s profile, with commas between them.</Text>
                <Button title="Add traits" secondary onPress={edit} />
              </>
            )}
          </>
        ) : null}
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.navigate("/room")} style={look.room}>
        <IconTile icon="room" bg={C.coin} ink={C.coinInk} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.mint }}>{pet.name}’s room</Text>
          <Text style={{ marginTop: 2, fontWeight: "600", color: "#fff" }}>Decorate with your coins</Text>
        </View>
        <Icon name="next" size={20} color="#fff" />
      </Pressable>

      <View style={{ height: 20 }} />
      <Button title="Settings" secondary onPress={() => router.push("/settings")} />
      <SwitchPetSheet visible={switching} onClose={() => setSwitching(false)} />
    </ScrollView>
  );
}

/** Shown for 3 seconds, counted from when this screen is back in view. Then its opacity drops to 0, and after that its space closes so the page below glides up. */
function SavedNotice({ onDone }: { onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [space] = useState(() => new Animated.Value(1)); // 1 = full height, 0 = closed
  const [height, setHeight] = useState<number | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useFocusEffect(
    useCallback(() => {
      opacity.setValue(1);
      space.setValue(1);
      const easing = Easing.inOut(Easing.ease);
      // Height cannot be animated by the native driver, and one view cannot mix both kinds.
      const hide = Animated.sequence([
        Animated.timing(opacity, { toValue: 0, delay: 3000, duration: 1000, easing, useNativeDriver: false }),
        Animated.timing(space, { toValue: 0, duration: 300, easing, useNativeDriver: false }),
      ]);
      hide.start(({ finished }) => {
        if (finished) done.current();
      });
      return () => hide.stop();
    }, [opacity, space]),
  );

  return (
    <Animated.View style={{ overflow: "hidden", opacity, height: height === null ? undefined : Animated.multiply(space, height) }}>
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={{ paddingTop: 14 }}>
        <View accessibilityRole="alert" style={look.notice}>
          <Text style={{ fontWeight: "600", color: C.greenText }}>Profile changes saved.</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const look = StyleSheet.create({
  // Covers the whole page, under the card (which has a higher zIndex).
  backdrop: { ...StyleSheet.absoluteFill, zIndex: 1 },
  notice: { padding: 12, borderRadius: 12, backgroundColor: C.pill },
  room: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14, padding: 16, borderRadius: 24, backgroundColor: C.green },
  panel: { marginTop: 14, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: "#ebe2cf", backgroundColor: PAPER.page },
  panelTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.4, color: PAPER.ink },
  detail: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  trait: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: PAPER.chip },
});
