import { router } from "expo-router";
import { Modal, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { PetAvatar } from "@/src/PetAvatar";
import { C, themed } from "@/src/theme";
import { Button, IconButton, styles } from "@/src/ui";

import { ageLabel } from "./logic";
import { usePets } from "./PetProvider";

/** Slides up from the bottom to choose which pet the whole app shows. Used by Home and Pets. */
export function SwitchPetSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { pet, pets, select } = usePets();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(23, 37, 31, 0.35)" }]} />
        <View style={[look.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={look.grabber} />
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Text style={[styles.h2, { marginTop: 0, marginBottom: 0 }]}>Switch pet</Text>
            <IconButton icon="close" label="Close switch pet" onPress={onClose} bg={C.pill} />
          </View>
          <Text style={[styles.muted, { marginBottom: 12 }]}>Choose whose care and journal you want to see.</Text>
          <ScrollView style={{ flexGrow: 0 }}>
            {pets.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: p.id === pet?.id }}
                onPress={() => {
                  select(p.id);
                  onClose();
                }}
                style={[styles.card, styles.row, { gap: 12 }, p.id === pet?.id && styles.cardSelected]}>
                <PetAvatar url={p.avatar_url} name={p.name} size={52} radius={18} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700" }}>{p.name}</Text>
                  <Text style={styles.muted}>{[p.breed ?? p.species, ageLabel(p.date_of_birth)].filter(Boolean).join(" · ")}</Text>
                </View>
                {p.id === pet?.id ? <Icon name="check" size={20} color={C.green} /> : null}
              </Pressable>
            ))}
          </ScrollView>
          <Button
            title="Add a pet"
            secondary
            onPress={() => {
              onClose();
              router.push("/pet-form");
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const look = themed(() => StyleSheet.create({
  sheet: { maxHeight: "85%", paddingHorizontal: 20, paddingTop: 12, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: C.sheet },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 8, backgroundColor: C.grabber },
}));
