// Authentication provider managing JWT session lifecycle, profile sync, and test bootstrap.
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi, getStoredToken, setStoredToken } from "@/lib/api";
import type { AuthUser, LanguageCode } from "@/lib/api-types";
import { DEFAULT_DEMO_AUTH_USER, getFallbackStore } from "@/lib/fallback-store";
import { AuthContext } from "./auth-context";

export function AuthProvider({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser?: AuthUser | null;
}) {
  const queryClient = useQueryClient();
  const hasExplicitInitial = initialUser !== undefined;
  const [token, setToken] = useState<string | null>(() =>
    hasExplicitInitial ? (initialUser ? "test-token" : null) : getStoredToken(),
  );
  const [user, setUser] = useState<AuthUser | null>(() => {
    if (hasExplicitInitial && initialUser && import.meta.env.MODE === "test") {
      getFallbackStore().currentUser = initialUser;
    }
    return hasExplicitInitial ? initialUser : null;
  });
  const [loading, setLoading] = useState<boolean>(
    () => !hasExplicitInitial && Boolean(getStoredToken()),
  );

  // Hydrate user profile from stored JWT token on mount
  useEffect(() => {
    if (hasExplicitInitial) return;
    const saved = getStoredToken();
    if (!saved) return;
    let cancelled = false;
    authApi
      .getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) {
          setStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasExplicitInitial]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      queryClient.clear();
      return res.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      fullName: string;
      password: string;
      preferredLanguage?: LanguageCode;
    }) => {
      const res = await authApi.register(payload);
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      queryClient.clear();
      return res.user;
    },
    [queryClient],
  );

  const loginWithGoogle = useCallback(
    async (payload: {
      email: string;
      fullName: string;
      preferredLanguage?: LanguageCode;
    }) => {
      const res = await authApi.loginWithGoogle({
        ...payload,
        googleIdToken: `google-oauth-${Date.now()}`,
      });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      queryClient.clear();
      return res.user;
    },
    [queryClient],
  );

  const updateProfile = useCallback(
    async (payload: { fullName?: string; preferredLanguage?: LanguageCode }) => {
      const updated = await authApi.updateMe(payload);
      setUser(updated);
      return updated;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if backend call fails
    }
    setStoredToken(null);
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      loginWithGoogle,
      updateProfile,
      logout,
    }),
    [user, token, loading, login, register, loginWithGoogle, updateProfile, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { DEFAULT_DEMO_AUTH_USER };
