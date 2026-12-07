"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { type UserAccessProfile } from "@/lib/access";

/*
  No login: the whole app runs as the demo admin.
  This only loads that profile so the sidebar, Admin page and access checks keep working.
*/

interface UserAccessContextValue {
  profile: UserAccessProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const UserAccessContext = createContext<UserAccessContextValue>({
  profile: null,
  loading: true,
  refreshProfile: async () => {},
});

export function useUserAccess(): UserAccessContextValue {
  return useContext(UserAccessContext);
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserAccessProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { profile?: UserAccessProfile };
        setProfile(data.profile ?? null);
      }
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  return (
    <UserAccessContext.Provider value={{ profile, loading, refreshProfile: loadProfile }}>
      {children}
    </UserAccessContext.Provider>
  );
}
