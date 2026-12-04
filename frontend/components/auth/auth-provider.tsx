
"use client";

import {
  createContext,
  useCallback,
  useContext,
} from "react";

import type { ReactNode } from "react";

import { useQueryClient } from "@tanstack/react-query";

import {
  authApi,
  type UserResponse,
} from "@/lib/api/auth";

import {
  CURRENT_USER_QUERY_KEY,
  useCurrentUser,
} from "@/components/hooks/use-current-user";

interface AuthContextType {
  user: UserResponse | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const {
    data: user,
    isLoading,
    isError,
  } = useCurrentUser();

  const logout = useCallback(async () => {
    try {
      // Ask backend to delete the HttpOnly cookie
      await authApi.logout();
    } catch (error) {
      console.error("Backend logout failed:", error);
    } finally {
      // Clear authenticated user and cached application data
      queryClient.clear();

      // Redirect to login
      window.location.replace("/login");
    }
  }, [queryClient]);

  const value: AuthContextType = {
    user,
    isAuthenticated: Boolean(user) && !isError,
    isLoading,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}
