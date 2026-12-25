import { router } from "expo-router";

import { Text } from "@/components/Themed";
import { C } from "@/src/theme";
import { styles } from "@/src/ui";


/** "By ..., you agree to MiJi's Terms and Privacy Policy", with both names opening their page. */
export function LegalLinks({ lead }: { lead: string }) {
  const link = { fontSize: 12, fontWeight: "700", color: C.greenText } as const;
  return (
    <Text style={[styles.muted, { fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 14 }]}>
      {lead}, you agree to MiJi’s{" "}
      <Text accessibilityRole="link" onPress={() => router.push("/terms")} style={link}>
        Terms
      </Text>{" "}
      and{" "}
      <Text accessibilityRole="link" onPress={() => router.push("/privacy")} style={link}>
        Privacy Policy
      </Text>
      .
    </Text>
  );
}
