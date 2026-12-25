import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator } from "react-native";

import { View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { styles } from "@/src/ui";

// Landing route for the Google redirect (miji-journal://auth-callback). The code/token in the URL is read
// by google.ts; this screen only exists so the router doesn't show "not found" while that finishes.
export default function AuthCallback() {
  const { session } = useAuth();

  // Once signed in (or already signed in, when only asking for calendar permission), don't stay here.
  useEffect(() => {
    if (!session) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [session]);

  return (
    <View style={[styles.screen, { justifyContent: "center" }]}>
      <ActivityIndicator />
    </View>
  );
}
