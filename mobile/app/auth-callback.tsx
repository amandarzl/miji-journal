import { ActivityIndicator } from "react-native";

import { View } from "@/components/Themed";
import { styles } from "@/src/ui";

// Landing route for the Google redirect (miji-journal://auth-callback). The code/token in the URL is read
// by signInWithGoogle(); this screen only exists so the router doesn't show "not found" while that finishes.
export default function AuthCallback() {
  return (
    <View style={[styles.screen, { justifyContent: "center" }]}>
      <ActivityIndicator />
    </View>
  );
}
