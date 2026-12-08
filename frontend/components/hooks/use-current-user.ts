"use client";

import { useQuery } from "@tanstack/react-query";
import { authApi } from "@/lib/api/auth";

export const CURRENT_USER_QUERY_KEY = ["current-user"] as const;

export function useCurrentUser() {
  const query = useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: authApi.getCurrentUser,
    staleTime: 60 * 1000,
    retry: false,
  });

  return {
    ...query,
    hasToken: Boolean(query.data),
    isMounted: true,
  };
}
