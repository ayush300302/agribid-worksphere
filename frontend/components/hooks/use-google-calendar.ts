"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { googleCalendarApi } from "@/lib/api/google-calendar";

export const GOOGLE_STATUS_QUERY_KEY = ["google-calendar", "status"] as const;
export const GOOGLE_EVENTS_QUERY_KEY = ["google-calendar", "events"] as const;

export function useGoogleCalendarStatus(enabled = true) {
  return useQuery({
    queryKey: GOOGLE_STATUS_QUERY_KEY,
    queryFn: googleCalendarApi.getStatus,
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useGoogleCalendarEvents(enabled = true) {
  return useQuery({
    queryKey: GOOGLE_EVENTS_QUERY_KEY,
    queryFn: googleCalendarApi.getEvents,
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useDisconnectGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: googleCalendarApi.disconnect,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: GOOGLE_STATUS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: GOOGLE_EVENTS_QUERY_KEY }),
      ]);
      toast.success("Google Calendar disconnected.");
    },
  });
}

export function useSyncGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: googleCalendarApi.syncDeadlines,
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({
        queryKey: GOOGLE_EVENTS_QUERY_KEY,
      });
      toast.success(
        `Synced ${res.synced_events} ticket deadline(s) to Google Calendar.`,
      );
    },
  });
}