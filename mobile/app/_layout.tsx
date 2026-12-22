import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import 'react-native-reanimated';

import { IntroSplash } from '@/components/IntroSplash';
import { useColorScheme } from '@/components/useColorScheme';
import { AuthProvider, useAuth } from '@/src/features/auth/AuthProvider';
import '@/src/features/calendar/reminders'; // registers the foreground notification handler
import { useReminderSync } from '@/src/features/calendar/useReminderSync';
import { PetProvider } from '@/src/features/pets/PetProvider';
import { RoomProvider } from '@/src/features/room/RoomProvider';
import { ProfileProvider, useProfile } from '@/src/features/profile/ProfileProvider';
import { PrefsProvider } from '@/src/features/settings/prefs';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

// No fixed anchor route: it is (tabs) for existing users and onboarding for new ones, so the first screen that is allowed is used.

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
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
            <RoomProvider>
              <RootLayoutNav />
            </RoomProvider>
          </PetProvider>
        </PrefsProvider>
      </ProfileProvider>
    </AuthProvider>
    <IntroSplash />
    </>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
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

  const theme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider value={theme}>
      <Stack>
        {/* First-time users: setup is a real page of its own; the Home tabs do not exist until it is finished. */}
        <Stack.Protected guard={!!session && !onboarded}>
          <Stack.Screen name="onboarding" options={{ title: "Welcome to miji", headerBackVisible: false, gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!session && onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="log" options={{ presentation: "modal", title: "Log care" }} />
          <Stack.Screen name="settings" options={{ presentation: "modal", title: "Settings" }} />
          <Stack.Screen name="appointment" options={{ presentation: "modal", title: "Appointment" }} />
          <Stack.Screen name="appointment-details" options={{ presentation: "modal", title: "Appointment details" }} />
          <Stack.Screen name="pet-members" options={{ presentation: "modal", title: "Sharing" }} />
          <Stack.Screen name="places" options={{ presentation: "modal", title: "Pet stores" }} />
          <Stack.Screen
            name="decor-shop"
            options={{ presentation: "formSheet", headerShown: false, sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true, sheetCornerRadius: 24, sheetLargestUndimmedDetentIndex: 0 }}
          />
        </Stack.Protected>
        {/* Used both during setup and later from the app. */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="goals" options={{ presentation: "modal", title: "Daily goals" }} />
          <Stack.Screen name="pet-form" options={{ presentation: "modal", title: "Pet" }} />
          <Stack.Screen name="privacy" options={{ presentation: "modal", title: "Privacy policy" }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
