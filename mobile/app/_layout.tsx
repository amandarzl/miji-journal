import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import 'react-native-reanimated';

import { IntroSplash } from '@/components/IntroSplash';
import { AuthProvider, useAuth } from '@/src/features/auth/AuthProvider';
import '@/src/features/calendar/reminders'; // registers the foreground notification handler
import { useReminderSync } from '@/src/features/calendar/useReminderSync';
import { PetProvider } from '@/src/features/pets/PetProvider';
import { ProfileProvider, useProfile } from '@/src/features/profile/ProfileProvider';
import { PrefsProvider } from '@/src/features/settings/prefs';
import { C, fontFor, isDark, useTheme } from '@/src/theme';

const navigationTheme = () => ({
  ...(isDark ? DarkTheme : DefaultTheme),
  colors: { ...(isDark ? DarkTheme : DefaultTheme).colors, primary: C.green, background: C.screen, card: C.screen, text: C.ink, border: C.line },
});

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

// No fixed anchor route: it is (tabs) for existing users and onboarding for new ones, so the first screen that is allowed is used.

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useTheme();
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <>
    <AuthProvider>
      <ProfileProvider>
        <PrefsProvider>
          <PetProvider>
            <RootLayoutNav />
          </PetProvider>
        </PrefsProvider>
      </ProfileProvider>
    </AuthProvider>
    <IntroSplash />
    </>
  );
}

function RootLayoutNav() {
  useTheme();
  const { session, loading } = useAuth();
  const { onboarded, loading: profileLoading } = useProfile();
  useReminderSync();

  // When setup finishes, the screens swap; send the user to Home explicitly, otherwise the router may land on a leftover screen.
  const setupDone = Boolean(session) && onboarded;
  const wasDone = useRef(setupDone);
  useEffect(() => {
    if (setupDone && !wasDone.current) router.replace("/(tabs)");
    wasDone.current = setupDone;
  }, [setupDone]);

  // A new user whose app opens (or reloads) on any other screen is sent to the welcome page until it has been shown; the router otherwise picks the
  // first allowed screen, which is "Daily goals".
  const pathname = usePathname();
  const ready = !loading && !(session && profileLoading);
  const seenWelcome = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (pathname === "/onboarding") seenWelcome.current = true;
    else if (session && !onboarded && !seenWelcome.current) router.replace("/onboarding");
  }, [ready, session, onboarded, pathname]);

  if (loading || (session && profileLoading)) return null;

  // Where to go when the page on screen closes (signing in or out). Without this the router picks the first open page by file name:
  // the privacy policy after signing out, or "Daily goals" after a first sign-in.
  const start = !session ? "/welcome" : onboarded ? "/" : "/onboarding";

  return (
    <ThemeProvider value={navigationTheme()}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {/* On iOS 26 and later headers are see-through by default and pages start underneath them, so the title would cover the content. */}
      <Stack screenOptions={{ headerTransparent: false, headerStyle: { backgroundColor: C.screen }, headerShadowVisible: false, headerTitleStyle: { fontFamily: fontFor('600') } }}>
        {/* First-time users: setup is a real page of its own; the Home tabs do not exist until it is finished. */}
        <Stack.Protected guard={!!session && !onboarded} redirectTo={start}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!session && onboarded} redirectTo={start}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="log" options={{ presentation: "modal", title: "Log care" }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="appointment" options={{ presentation: "modal", title: "Appointment" }} />
          <Stack.Screen name="appointment-details" options={{ presentation: "modal", headerShown: false }} />
          <Stack.Screen name="pet-members" options={{ presentation: "modal", title: "Sharing" }} />
          <Stack.Screen name="places" options={{ presentation: "modal", title: "Pet stores" }} />
          <Stack.Screen name="moment" options={{ presentation: "modal", headerShown: false }} />
          <Stack.Screen name="note" options={{ headerShown: false }} />
          <Stack.Screen name="share" options={{ headerShown: false, presentation: "fullScreenModal" }} />
        </Stack.Protected>
        {/* Used both during setup and later from the app. */}
        <Stack.Protected guard={!!session} redirectTo={start}>
          <Stack.Screen name="goals" options={{ presentation: "modal", title: "Daily goals" }} />
          <Stack.Screen name="pet-form" options={{ presentation: "modal", title: "Pet" }} />
        </Stack.Protected>
        <Stack.Protected guard={!session} redirectTo={start}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ title: "Sign in", headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ title: "Sign up", headerShown: false }} />
          <Stack.Screen name="forgot-password" options={{ title: "Reset password", headerShown: false }} />
        </Stack.Protected>
        {/* Signed in or not. Last, so it is never the screen the app opens on. */}
        <Stack.Screen name="privacy" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="terms" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
