"use client";

import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "@/lib/api/dashboard";
import { searchApi } from "@/lib/api/search";

export const DASHBOARD_SUMMARY_QUERY_KEY = ["dashboard-summary"] as const;

export function useDashboardSummary(enabled = true) {
  return useQuery({
    queryKey: DASHBOARD_SUMMARY_QUERY_KEY,
    queryFn: dashboardApi.getSummary,
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useGlobalSearch(query: string, enabled = true) {
  const cleaned = query.trim();
  return useQuery({
    queryKey: ["global-search", cleaned],
    queryFn: () => searchApi.search(cleaned, 6),
    enabled: enabled && cleaned.length > 0,
    staleTime: 15 * 1000,
    retry: false,
  });
}
