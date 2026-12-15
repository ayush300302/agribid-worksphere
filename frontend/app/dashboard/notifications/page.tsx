"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Loader2,
  SlidersHorizontal,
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
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import type { NotificationPreferencesUpdate } from "@/lib/api/notifications";

function formatNotifTimestamp(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTypeLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function NotificationsPage() {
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

  const prefRows: {
    key: keyof NotificationPreferencesUpdate;
    label: string;
    description: string;
  }[] = [
    {
      key: "notify_assignments",
      label: "Assignments & Reassignments",
      description: "Notify me when a ticket or QA task is assigned to me.",
    },
    {
      key: "notify_status_changes",
      label: "Status, Priority & Reviews",
      description: "Notify me on workflow moves, reviews, testing, and priority changes.",
    },
    {
      key: "notify_comments_mentions",
      label: "Comments & @Mentions",
      description: "Notify me when teammates comment on or mention me on a ticket.",
    },
    {
      key: "notify_deadlines",
      label: "Upcoming Deadlines & Overdue",
      description: "Notify me when assigned tickets are due within 48 hours or overdue.",
    },
    {
      key: "notify_project_updates",
      label: "Project & Sprint Updates",
      description: "Notify me when added to a project or when sprints start/complete.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Stay updated on ticket assignments, status changes, @mentions, and deadlines.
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
        {/* Notifications Feed */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUnreadOnly(false);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !unreadOnly
                    ? "bg-[#14532D] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnreadOnly(true);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  unreadOnly
                    ? "bg-[#14532D] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-14 text-gray-500">
              <Loader2 size={22} className="animate-spin text-[#14532D]" />
              <span className="ml-2 text-sm">Loading notifications...</span>
            </div>
          ) : isError ? (
            <p className="p-6 text-sm text-red-600">
              {extractApiErrorMessage(error, "Unable to load notifications.")}
            </p>
          ) : items.length === 0 ? (
            <div className="py-14 text-center">
              <Bell size={28} className="mx-auto text-gray-300" />
              <p className="mt-2 text-sm font-medium text-gray-700">
                {unreadOnly
                  ? "No unread notifications."
                  : "No notifications yet."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {items.map((item) => {
                const targetHref = item.ticket_id
                  ? `/dashboard/tickets/${item.ticket_id}`
                  : item.project_id
                    ? `/dashboard/projects/${item.project_id}`
                    : null;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start ${
                      item.is_read ? "bg-white" : "bg-green-50/40"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.is_read && (
                          <span className="h-2 w-2 rounded-full bg-[#14532D]" />
                        )}
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-700">
                          {formatTypeLabel(item.notification_type)}
                        </span>
                        <span className="text-xs font-bold text-gray-900">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700">{item.message}</p>
                      <p className="text-[11px] text-gray-400">
                        {formatNotifTimestamp(item.created_at)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {targetHref && (
                        <Link
                          href={targetHref}
                          onClick={() => {
                            if (!item.is_read) markRead.mutate(item.id);
                          }}
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-[#14532D] hover:bg-green-50"
                        >
                          Open
                        </Link>
                      )}
                      {!item.is_read && (
                        <button
                          type="button"
                          disabled={markRead.isPending}
                          onClick={() => markRead.mutate(item.id)}
                          title="Mark as read"
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                        >
                          <Check size={13} />
                          Read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50/60 px-4 py-3">
              <span className="text-xs text-gray-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
                >
                  <ChevronLeft size={13} />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
                >
                  Next
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notification Preferences Card */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:self-start">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-[#14532D]" />
            <h2 className="text-sm font-bold text-gray-900">
              Notification Preferences
            </h2>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Choose which workspace events trigger alerts for your account.
          </p>

          {prefsLoading || !prefs ? (
            <div className="flex items-center py-8 text-xs text-gray-500">
              <Loader2 size={15} className="mr-2 animate-spin text-[#14532D]" />
              Loading preferences...
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {prefRows.map((row) => {
                const checked = Boolean(prefs[row.key]);
                return (
                  <label
                    key={row.key}
                    className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50/70"
                  >
                    <div>
                      <p className="text-xs font-semibold text-gray-900">
                        {row.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        {row.description}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={updatePrefs.isPending}
                      onChange={(event) =>
                        handleTogglePreference(row.key, event.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-[#14532D]"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
