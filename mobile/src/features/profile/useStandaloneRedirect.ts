import { router } from "expo-router";
import { useEffect } from "react";

import { useProfile } from "@/src/features/profile/ProfileProvider";

// "Daily goals" and the pet form are opened from other screens. If one of them is the only screen (after an app reload),
// there is nothing to go back to, so go to the welcome page (new users) or Home instead of staying on a bare page.
export function useStandaloneRedirect() {
  const { onboarded } = useProfile();
  useEffect(() => {
    if (!router.canGoBack()) router.replace(onboarded ? "/(tabs)" : "/onboarding");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
