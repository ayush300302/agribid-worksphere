"use client";

import Link from "next/link";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import type { NotificationItem } from "@/types/notifications.types";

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

interface NotificationsFeedProps {
  items: NotificationItem[];
  unreadOnly: boolean;
  unreadCount: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isMarkingRead: boolean;
  onFilterChange: (unreadOnly: boolean) => void;
  onPageChange: (page: number) => void;
  onMarkRead: (id: number) => void;
}

export function NotificationsFeed({
  items,
  unreadOnly,
  unreadCount,
  page,
  totalPages,
  isLoading,
  isError,
  error,
  isMarkingRead,
  onFilterChange,
  onPageChange,
  onMarkRead,
}: NotificationsFeedProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:col-span-2">
      <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFilterChange(false)}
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
            onClick={() => onFilterChange(true)}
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
            {unreadOnly ? "No unread notifications." : "No notifications yet."}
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
                        if (!item.is_read) onMarkRead(item.id);
                      }}
                      className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-[#14532D] hover:bg-green-50"
                    >
                      Open
                    </Link>
                  )}
                  {!item.is_read && (
                    <button
                      type="button"
                      disabled={isMarkingRead}
                      onClick={() => onMarkRead(item.id)}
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
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
            >
              <ChevronLeft size={13} />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
            >
              Next
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
