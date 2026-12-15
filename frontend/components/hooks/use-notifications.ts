"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import {
  getNotificationStreamUrl,
  notificationsApi,
  type NotificationItem,
  type NotificationPreferencesUpdate,
} from "@/lib/api/notifications";

export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;
export const NOTIFICATION_PREFS_QUERY_KEY = [
  "notification-preferences",
] as const;

export function useNotifications(
  params: { unread_only?: boolean; page?: number; page_size?: number } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, params],
    queryFn: () => notificationsApi.getNotifications(params),
    enabled,
    staleTime: 20 * 1000,
    refetchInterval: 45 * 1000,
    retry: false,
  });
}

export function useNotificationStream(enabled = true) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [isLive, setIsLive] = useState(false);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const lastAuthRefreshRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    let cancelled = false;
    const source = new EventSource(getNotificationStreamUrl(), {
      withCredentials: true,
    });

    const handleConnected = () => {
      if (!cancelled) {
        setIsLive(true);
      }
    };

    const handleNotification = (event: MessageEvent<string>) => {
      if (cancelled) return;
      try {
        const item = JSON.parse(event.data) as NotificationItem;
        if (item?.id && seenIdsRef.current.has(item.id)) {
          return;
        }
        if (item?.id) {
          seenIdsRef.current.add(item.id);
          if (seenIdsRef.current.size > 200) {
            const oldest = seenIdsRef.current.values().next().value;
            if (oldest !== undefined) {
              seenIdsRef.current.delete(oldest);
            }
          }
        }

        void queryClient.invalidateQueries({
          queryKey: NOTIFICATIONS_QUERY_KEY,
        });

        const targetHref = item.ticket_id
          ? `/dashboard/tickets/${item.ticket_id}`
          : item.project_id
            ? `/dashboard/projects/${item.project_id}`
            : "/dashboard/notifications";

        toast.info(item.title, {
          description: item.message,
          action: {
            label: "View",
            onClick: () => router.push(targetHref),
          },
        });
      } catch {
        void queryClient.invalidateQueries({
          queryKey: NOTIFICATIONS_QUERY_KEY,
        });
      }
    };

    const handleError = () => {
      if (cancelled) return;
      setIsLive(false);

      const now = Date.now();
      if (now - lastAuthRefreshRef.current > 15_000) {
        lastAuthRefreshRef.current = now;
        void apiClient.get("/auth/me").catch(() => {
          // Session refresh interceptor handles expired tokens or triggers logout.
        });
      }
    };

    source.addEventListener("connected", handleConnected);
    source.addEventListener("notification", handleNotification as EventListener);
    source.onerror = handleError;

    return () => {
      cancelled = true;
      setIsLive(false);
      source.removeEventListener("connected", handleConnected);
      source.removeEventListener("notification", handleNotification as EventListener);
      source.close();
    };
  }, [enabled, queryClient, router]);

  return { isLive: enabled && isLive };
}

export function useNotificationPreferences(enabled = true) {
  return useQuery({
    queryKey: NOTIFICATION_PREFS_QUERY_KEY,
    queryFn: notificationsApi.getPreferences,
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: number) =>
      notificationsApi.markAsRead(notificationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.markAllAsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
      toast.success("All notifications marked as read.");
    },
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: NotificationPreferencesUpdate) =>
      notificationsApi.updatePreferences(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATION_PREFS_QUERY_KEY,
      });
      toast.success("Notification preferences saved.");
    },
  });
}

export function useRunDeadlineReminders() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.runDeadlineReminders,
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
      toast.success(
        `Reminders checked: ${res.due_soon_created} due-soon, ${res.overdue_created} overdue.`,
      );
    },
  });
}
