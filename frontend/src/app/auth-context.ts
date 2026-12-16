// Authentication state contract and consumer hook for TeamHub.
import { createContext, useContext } from "react";
import type { AuthUser, LanguageCode } from "@/lib/api-types";

export interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    email: string;
    fullName: string;
    password: string;
    preferredLanguage?: LanguageCode;
  }) => Promise<AuthUser>;
  loginWithGoogle: (payload: {
    email: string;
    fullName: string;
    preferredLanguage?: LanguageCode;
  }) => Promise<AuthUser>;
  updateProfile: (payload: {
    fullName?: string;
    preferredLanguage?: LanguageCode;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
