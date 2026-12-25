// The shared look of Sign in, Sign up and Forgot password: a green top, the form, and a line at the bottom.
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text, View } from "@/components/Themed";
import { Icon } from "@/src/Icon";
import { C, SHADOW, themed } from "@/src/theme";
import { styles } from "@/src/ui";

type Link = { label: string; onPress: () => void };

export function AuthLayout({ title, heading, top, bottom, question, children }: { title: string; heading: string; top?: Link; bottom?: Link; question?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace("/welcome"));
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: C.screen }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={[auth.top, { paddingTop: insets.top + 8 }]}>
          <View style={auth.bar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={auth.back}>
              <Icon name="back" size={20} color={C.green} />
            </Pressable>
            {top ? (
              <Pressable accessibilityRole="button" onPress={top.onPress} hitSlop={10}>
                <Text style={{ color: "#ffffff", fontWeight: "600" }}>{top.label}</Text>
              </Pressable>
            ) : null}
          </View>
          <Text accessibilityRole="header" style={auth.title}>
            {title}
          </Text>
        </View>

        <View style={auth.body}>
          <Text style={{ fontSize: 17, fontWeight: "600", marginBottom: 14 }}>{heading}</Text>
          {children}
        </View>

        {bottom ? (
          <View style={[auth.bottom, { paddingBottom: insets.bottom + 20 }]}>
            <Text style={[styles.muted, { fontSize: 13 }]}>{question}</Text>
            <Pressable accessibilityRole="button" onPress={bottom.onPress} hitSlop={10}>
              <Text style={auth.link}>{bottom.label}</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A rounded field with its name inside it. `secret` adds the eye that shows the password. */
export function AuthField({ label, secret, ...props }: { label: string; secret?: boolean } & TextInputProps) {
  const [shown, setShown] = useState(false);
  return (
    <View style={auth.field}>
      <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={C.muted} secureTextEntry={secret && !shown} autoCapitalize="none" autoCorrect={false} {...props} style={[styles.inputText, auth.input]} />
      {secret ? (
        <Pressable accessibilityRole="button" accessibilityLabel={shown ? "Hide password" : "Show password"} onPress={() => setShown(!shown)} hitSlop={10}>
          <Icon name={shown ? "eyeOff" : "eye"} color={C.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function AuthButton({ title, onPress, busy, secondary, mark }: { title: string; onPress: () => void; busy?: boolean; secondary?: boolean; mark?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [auth.button, secondary && styles.buttonSecondary, (busy || pressed) && { opacity: 0.7 }]}>
      {busy ? (
        <ActivityIndicator color={secondary ? C.green : "#ffffff"} />
      ) : (
        <>
          {mark ? <Text style={{ fontSize: 17, fontWeight: "700", color: C.greenText }}>{mark}</Text> : null}
          <Text style={[styles.buttonText, { fontSize: 16 }, secondary && { color: C.greenText }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const auth = themed(() => StyleSheet.create({
  top: { backgroundColor: C.green, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, paddingHorizontal: 20, paddingBottom: 34 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "transparent" },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: C.card },
  title: { color: "#ffffff", fontSize: 25, fontWeight: "600", textAlign: "center", alignSelf: "center", maxWidth: 220, marginTop: 14 },
  body: { flexGrow: 1, padding: 20, paddingTop: 24, backgroundColor: "transparent" },
  field: { flexDirection: "row", alignItems: "center", minHeight: 52, borderRadius: 18, paddingHorizontal: 16, marginBottom: 10, backgroundColor: C.card, ...SHADOW.soft },
  input: { flex: 1, minHeight: 52, padding: 0 },
  button: { flexDirection: "row", gap: 10, minHeight: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: C.green, marginTop: 4 },
  bottom: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 5, paddingTop: 8, backgroundColor: "transparent" },
  link: { fontSize: 13, fontWeight: "700", color: C.greenText, textDecorationLine: "underline" },
}));
