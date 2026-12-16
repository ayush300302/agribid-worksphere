"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ExternalLink,
  Loader2,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";

import {
  useDisconnectGoogleCalendar,
  useGoogleCalendarEvents,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from "@/components/hooks/use-google-calendar";
import { googleCalendarApi } from "@/lib/api/google-calendar";

export function GoogleCalendarPanel() {
  const [open, setOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: status, isLoading: statusLoading } = useGoogleCalendarStatus();
  const isConnected = Boolean(status?.connected);

  const { data: events = [], isLoading: eventsLoading } =
    useGoogleCalendarEvents(isConnected && open);
  const disconnect = useDisconnectGoogleCalendar();
  const syncDeadlines = useSyncGoogleCalendar();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handleConnect() {
    try {
      setConnecting(true);
      const { auth_url } = await googleCalendarApi.getConnectUrl();
      window.location.href = auth_url;
    } catch {
      toast.error("Failed to start Google Calendar connection.");
      setConnecting(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Google Calendar sync"
        title={
          isConnected
            ? `Google Calendar (${status?.google_email ?? "Connected"})`
            : "Connect Google Calendar"
        }
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-xs transition-colors hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D]"
      >
        <Calendar size={17} />
        {isConnected && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"
          />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-gray-900">
                  Google Calendar
                </h3>
                {isConnected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Connected
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-gray-500">
                {statusLoading
                  ? "Checking connection..."
                  : isConnected
                    ? status?.google_email ?? "Google Account"
                    : "Sync ticket deadlines to Google Calendar"}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/60 px-4 py-2.5">
            {isConnected ? (
              <>
                <button
                  type="button"
                  disabled={syncDeadlines.isPending}
                  onClick={() => syncDeadlines.mutate()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                >
                  {syncDeadlines.isPending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <RefreshCw size={13} />
                  )}
                  Sync Deadlines
                </button>
                <button
                  type="button"
                  disabled={disconnect.isPending}
                  onClick={() => disconnect.mutate()}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <Unlink size={13} />
                  Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={connecting || statusLoading}
                onClick={handleConnect}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {connecting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Calendar size={14} />
                )}
                Connect Google Calendar
              </button>
            )}
          </div>

          {/* Upcoming Events */}
          {isConnected && (
            <div className="max-h-60 overflow-y-auto p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Upcoming Events ({events.length})
              </p>
              {eventsLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-gray-400">
                  <Loader2 size={14} className="animate-spin" />
                  Loading events...
                </div>
              ) : events.length === 0 ? (
                <p className="py-4 text-center text-xs text-gray-400">
                  No upcoming Google Calendar events.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {events.slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/70 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-800">
                          {ev.title}
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {ev.start ?? "No date"}
                        </p>
                      </div>
                      {ev.html_link && (
                        <a
                          href={
                            status?.google_email
                              ? `${ev.html_link}${ev.html_link.includes("?") ? "&" : "?"}authuser=${encodeURIComponent(status.google_email)}`
                              : ev.html_link
                          }
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open in Google Calendar"
                          className="shrink-0 text-[#14532D] hover:underline"
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
