import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";

import { Text, View } from "@/components/Themed";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { supabase } from "@/src/lib/supabase";
import { C, useTheme } from "@/src/theme";
import { Button, styles } from "@/src/ui";

/** Google sign-in reads its own code in google.ts; give it this long before treating the link as an email one. */
const WAIT = 3000;

// Where the Google redirect and the "confirm your email" link land (miji-journal://auth-callback).
export default function AuthCallback() {
  useTheme();
  const { session } = useAuth();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [stuck, setStuck] = useState(false); // nothing signed us in

  // Once signed in (or already signed in, when only asking for calendar permission), don't stay here.
  useEffect(() => {
    if (!session) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [session]);

  // An email link signs in by its code, on the phone that registered. Anywhere else the email is still confirmed.
  useEffect(() => {
    if (session) return;
    const timer = setTimeout(async () => {
      try {
        if (params.code && !(await supabase.auth.exchangeCodeForSession(params.code)).error) return;
      } catch {
        // fall through to the message below
      }
      setStuck(true);
    }, WAIT);
    return () => clearTimeout(timer);
  }, [session, params.code]);

  return (
    <View style={[styles.screen, { justifyContent: "center", gap: 12 }]}>
      {stuck && !session ? (
        <>
          <Text accessibilityRole="header" style={[styles.h1, { textAlign: "center" }]}>
            {params.error_description ? "That link didn’t work" : "Email confirmed"}
          </Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>{params.error_description ?? "You can sign in now."}</Text>
          <Button title="Go to sign in" onPress={() => router.replace("/sign-in")} />
        </>
      ) : (
        <ActivityIndicator color={C.green} />
      )}
    </View>
  );
}
