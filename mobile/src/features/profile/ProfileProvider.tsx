import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "@/src/features/auth/AuthProvider";
import { supabase } from "@/src/lib/supabase";

export type Role = "owner" | "caretaker" | "vet";
export const ROLE_OPTIONS: { key: Role; label: string }[] = [
  { key: "owner", label: "Owner" },
  { key: "caretaker", label: "Caretaker" },
  { key: "vet", label: "Vet" },
];

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role | null;
  onboarded_at: string | null;
};

type ProfileState = {
  profile: Profile | null;
  loading: boolean;
  /**
   * Has the first-run setup been done? If the profile could not be loaded (offline, or the onboarding column is not in the
   * database yet) we say true, so nobody gets trapped on the setup screens.
   */
  onboarded: boolean;
  updateProfile: (input: { full_name: string | null; role: Role }) => Promise<string | null>; // returns error message
  completeOnboarding: () => Promise<string | null>;
  restartOnboarding: () => Promise<string | null>;
};

const ProfileContext = createContext<ProfileState | null>(null);
const COLUMNS = "id, email, full_name, role, onboarded_at";

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  // Remember WHICH user the loaded profile belongs to, so a different user signing in never briefly sees the previous user's profile.
  const [loaded, setLoaded] = useState<{ userId: string; profile: Profile | null; failed: boolean } | null>(null);
  const current = loaded && loaded.userId === userId ? loaded : null;
  const profile = current?.profile ?? null;
  const failed = current?.failed ?? false;
  const loading = !current;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select(COLUMNS)
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        setLoaded({ userId, profile: error ? null : ((data as Profile | null) ?? null), failed: Boolean(error) || !data });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const patch = useCallback(
    async (values: Record<string, unknown>) => {
      if (!userId) return "Not signed in.";
      const { data, error } = await supabase
        .from("profiles")
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq("id", userId)
        .select(COLUMNS)
        .single();
      if (error) return error.message;
      setLoaded({ userId, profile: data as Profile, failed: false });
      return null;
    },
    [userId],
  );

  const value = useMemo<ProfileState>(
    () => ({
      profile: userId ? profile : null,
      loading: userId ? loading : false,
      onboarded: !userId || failed || Boolean(profile?.onboarded_at),
      updateProfile: (input) => patch(input),
      completeOnboarding: () => patch({ onboarded_at: new Date().toISOString() }),
      restartOnboarding: () => patch({ onboarded_at: null }),
    }),
    [userId, profile, failed, loading, patch],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
