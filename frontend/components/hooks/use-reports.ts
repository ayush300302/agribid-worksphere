"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { reportsApi, type ReportFilterParams } from "@/lib/api/reports";

export const REPORTS_QUERY_KEY = ["reports"] as const;

export function useReportsOverview(
  params: ReportFilterParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: [...REPORTS_QUERY_KEY, params],
    queryFn: () => reportsApi.getOverview(params),
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useExportReportsCsv() {
  return useMutation({
    mutationFn: (params: ReportFilterParams = {}) =>
      reportsApi.downloadCsv(params),
    onSuccess: () => {
      toast.success("Report exported as CSV.");
    },
  });
}
