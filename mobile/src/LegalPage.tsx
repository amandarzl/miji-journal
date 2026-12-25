import { router } from "expo-router";
import { Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { C } from "@/src/theme";
import { IconButton, styles } from "@/src/ui";

/** The privacy policy and the terms: a titled list of sections with its own back button. */
export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: { title: string; body: string }[] }) {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  // An iPhone modal already sits below the status bar; Android's covers the whole screen.
  const top = Platform.OS === "ios" ? 12 : insets.top + 8;
  // There may be nothing to go back to, for example after the app reloads on this page.
  const back = () => (router.canGoBack() ? router.back() : router.replace(session ? "/" : "/welcome"));

  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <View style={[styles.row, { paddingTop: top, paddingHorizontal: 12, paddingBottom: 4, backgroundColor: "transparent" }]}>
        <IconButton icon="back" label="Back" onPress={back} bg={C.card} />
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: "center", fontSize: 17, fontWeight: "600", marginRight: 44 }}>
          {title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.muted}>Last updated {updated}</Text>
        {sections.map((section) => (
          <View key={section.title} style={{ marginTop: 20, backgroundColor: "transparent" }}>
            <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: "600", marginBottom: 6 }}>
              {section.title}
            </Text>
            <Text style={{ lineHeight: 22 }}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
