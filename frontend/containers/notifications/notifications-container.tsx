"use client";

import { useState } from "react";
import {
  CheckCheck,
  CheckCircle2,
  CircleAlert,
  Clock,
  Loader2,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPreferences,
  useNotifications,
  useRunDeadlineReminders,
  useUpdateNotificationPreferences,
} from "@/components/hooks/use-notifications";
import { NotificationPreferencesCard } from "@/components/notifications/notification-preferences-card";
import { NotificationsFeed } from "@/components/notifications/notifications-feed";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import type {
  NotificationPreferencesUpdate,
  NotificationPrefRow,
} from "@/types/notifications.types";

const PREF_ROWS: NotificationPrefRow[] = [
  {
    key: "notify_assignments",
    label: "Assignments & Reassignments",
    description: "Notify me when a ticket or QA task is assigned to me.",
  },
  {
    key: "notify_status_changes",
    label: "Status, Priority & Reviews",
    description:
      "Notify me on workflow moves, reviews, testing, and priority changes.",
  },
  {
    key: "notify_comments_mentions",
    label: "Comments & @Mentions",
    description:
      "Notify me when teammates comment on or mention me on a ticket.",
  },
  {
    key: "notify_deadlines",
    label: "Upcoming Deadlines & Overdue",
    description:
      "Notify me when assigned tickets are due within 48 hours or overdue.",
  },
  {
    key: "notify_project_updates",
    label: "Project & Sprint Updates",
    description:
      "Notify me when added to a project or when sprints start/complete.",
  },
];

export function NotificationsContainer() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" || currentUser?.role === "Project Manager";

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const { data, isLoading, isError, error } = useNotifications({
    unread_only: unreadOnly,
    page,
    page_size: 20,
  });

  const { data: prefs, isLoading: prefsLoading } = useNotificationPreferences();

  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const updatePrefs = useUpdateNotificationPreferences();
  const runReminders = useRunDeadlineReminders();

  const items = data?.items ?? [];
  const totalPages = data?.total_pages ?? 1;
  const unreadCount = data?.unread_count ?? 0;

  async function handleTogglePreference(
    key: keyof NotificationPreferencesUpdate,
    nextVal: boolean,
  ) {
    setBannerError("");
    setBannerSuccess("");
    try {
      await updatePrefs.mutateAsync({ [key]: nextVal });
      setBannerSuccess("Notification preference saved.");
    } catch (err) {
      setBannerError(
        extractApiErrorMessage(err, "Failed to update preferences."),
      );
    }
  }

  async function handleRunReminders() {
    setBannerError("");
    setBannerSuccess("");
    try {
      const res = await runReminders.mutateAsync();
      setBannerSuccess(
        `Reminder scan complete: ${res.due_soon_created} due-soon and ${res.overdue_created} overdue notifications generated.`,
      );
    } catch (err) {
      setBannerError(
        extractApiErrorMessage(err, "Failed to run deadline reminders."),
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Stay updated on ticket assignments, status changes, @mentions, and
            deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminOrPM && (
            <button
              type="button"
              disabled={runReminders.isPending}
              onClick={handleRunReminders}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {runReminders.isPending ? (
                <Loader2 size={14} className="animate-spin text-[#14532D]" />
              ) : (
                <Clock size={14} />
              )}
              Check Deadline Reminders
            </button>
          )}

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {markAllRead.isPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <CheckCheck size={14} />
              )}
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {bannerSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 size={16} />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <CircleAlert size={16} />
          <span>{bannerError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <NotificationsFeed
          items={items}
          unreadOnly={unreadOnly}
          unreadCount={unreadCount}
          page={page}
          totalPages={totalPages}
          isLoading={isLoading}
          isError={isError}
          error={error}
          isMarkingRead={markRead.isPending}
          onFilterChange={(nextUnreadOnly) => {
            setUnreadOnly(nextUnreadOnly);
            setPage(1);
          }}
          onPageChange={setPage}
          onMarkRead={(id) => markRead.mutate(id)}
        />

        <NotificationPreferencesCard
          rows={PREF_ROWS}
          prefs={prefs as unknown as Record<string, unknown> | undefined}
          isLoading={prefsLoading}
          isUpdating={updatePrefs.isPending}
          onTogglePreference={handleTogglePreference}
        />
      </div>
    </div>
  );
}
