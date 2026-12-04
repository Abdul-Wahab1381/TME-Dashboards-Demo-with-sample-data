"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  clearRedirectMark,
  goToHub,
  redirectLooped,
} from "@/lib/session-sync";
import {
  canAccessDashboard,
  isDashboardRoute,
  type UserAccessProfile,
} from "@/lib/access";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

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

function AuthLoadingScreen({
  message = "Verifying session...",
  action,
  spinner = true,
}: {
  message?: string;
  action?: React.ReactNode;
  spinner?: boolean;
}) {
  return (
    <div className="login-guard-screen" role="status" aria-live="polite">
      <div className="login-guard-card">
        <div className="login-guard-brand">
          <img
            src="/brand-favicon.png"
            alt="Northstar Education"
            width={34}
            height={34}
          />
        </div>
        <div className="login-guard-spinner">
          {spinner && <Loader2 size={20} className="nx-spin" />}
          <span>{message}</span>
        </div>
        {action}
      </div>
    </div>
  );
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [profile, setProfile] = useState<UserAccessProfile | null>(null);
  const [stuck, setStuck] = useState(false);
  const isLoginRoute = pathname === "/login";
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

  const loadProfile = useCallback(async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      let nextProfile: UserAccessProfile | null = null;
      try {
        const res = await fetch("/api/auth/me", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { profile?: UserAccessProfile };
          nextProfile = data.profile ?? null;
        }
      } finally {
        clearTimeout(timer);
      }
      if (!nextProfile) {
        setProfile(null);
        setStatus("unauthenticated");
        return;
      }
      if (nextProfile.active === false) {
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        setProfile(null);
        setStatus("unauthenticated");
        router.replace("/login?reason=disabled");
        return;
      }
      setProfile(nextProfile);
      setStatus("authenticated");
    } catch {
      setProfile(null);
      setStatus("unauthenticated");
    }
  }, [router]);

  const refreshProfile = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const unauthorizedAdmin =
    status === "authenticated" && isAdminRoute && profile?.role !== "admin";

  const unauthorizedDashboard =
    status === "authenticated" &&
    profile?.role === "user" &&
    isDashboardRoute(pathname) &&
    !canAccessDashboard(profile, pathname);

  useEffect(() => {
    if (status === "unauthenticated" && !isLoginRoute) {
      router.replace("/login");
    } else if (status === "authenticated" && !isLoginRoute) {
      clearRedirectMark();
      if (unauthorizedAdmin || unauthorizedDashboard) router.replace("/hub");
    } else if (status === "authenticated" && isLoginRoute) {
      if (redirectLooped()) {
        setStuck(true);
      } else {
        goToHub();
      }
    } else if (unauthorizedAdmin || unauthorizedDashboard) {
      router.replace("/hub");
    }
  }, [status, isLoginRoute, unauthorizedAdmin, unauthorizedDashboard, router]);

  let content: React.ReactNode = children;

  if (status === "loading") {
    content = <AuthLoadingScreen message="Verifying your session..." />;
  } else if (status === "unauthenticated" && !isLoginRoute) {
    content = <AuthLoadingScreen message="Redirecting to sign in..." />;
  } else if (status === "authenticated" && isLoginRoute && stuck) {
    content = (
      <AuthLoadingScreen
        message="We couldn't open the hub. Please sign in again."
        spinner={false}
        action={
          <button
            type="button"
            className="btn-primary"
            style={{ marginTop: 14 }}
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
              clearRedirectMark();
              window.location.replace("/login");
            }}
          >
            Sign in again
          </button>
        }
      />
    );
  } else if (status === "authenticated" && isLoginRoute) {
    content = <AuthLoadingScreen message="Opening Central Hub..." />;
  } else if (unauthorizedAdmin || unauthorizedDashboard) {
    content = <AuthLoadingScreen message="Checking access permissions..." />;
  }

  return (
    <UserAccessContext.Provider
      value={{
        profile,
        loading: status === "loading",
        refreshProfile,
      }}
    >
      {content}
    </UserAccessContext.Provider>
  );
}
