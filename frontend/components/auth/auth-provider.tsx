"use client";

import { createContext, useCallback, useContext, useEffect } from "react";

import type { ReactNode } from "react";

import { useQueryClient } from "@tanstack/react-query";

import { authApi, type UserResponse } from "@/lib/api/auth";

import { useCurrentUser } from "@/components/hooks/use-current-user";

interface AuthContextType {
  user: UserResponse | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user, isLoading, isError } = useCurrentUser();

  // ==========================================
  // Logout
  // ==========================================

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error("Backend logout failed:", error);
    } finally {
      queryClient.clear();
      window.location.replace("/login");
    }
  }, [queryClient]);

  // ==========================================
  // Handle Expired Authentication Session
  // ==========================================

  useEffect(() => {
    const handleSessionExpired = () => {
      // Clear user data and cached application data.
      queryClient.clear();

      // Ask backend to clear authentication cookies.
      void authApi.logout().catch((error) => {
        console.error("Session cleanup failed:", error);
      });

      // Avoid redirecting away from public auth pages.
      const publicAuthPaths = ["/login", "/forgot-password", "/reset-password"];
      if (!publicAuthPaths.includes(window.location.pathname)) {
        window.location.replace("/login");
      }
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, [queryClient]);

  // ==========================================
  // Authentication Context
  // ==========================================

  const value: AuthContextType = {
    user,
    isAuthenticated: Boolean(user) && !isError,
    isLoading,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ==========================================
// Authentication Hook
// ==========================================

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}
