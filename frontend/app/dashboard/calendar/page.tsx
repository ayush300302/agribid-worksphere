"use client";

import { GoogleCalendarPanel } from "@/components/calendar/google-calendar-panel";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  X,
} from "lucide-react";

import { useProjects } from "@/components/hooks/use-projects";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import { useTickets } from "@/components/hooks/use-tickets";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import type { Ticket, TicketPriority, TicketStatus } from "@/lib/api/tickets";

type CalendarMode = "month" | "week";

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function CalendarPage() {
  const [mode, setMode] = useState<CalendarMode>("month");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "">("");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const { data: projects = [] } = useProjects();

  const { startIso, endIso, daysList, headingLabel } = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();

    if (mode === "week") {
      const start = new Date(anchorDate);
      start.setDate(start.getDate() - start.getDay());
      const days: Date[] = [];
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push(d);
      }
      const end = days[6];
      const label = `${start.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      })} – ${end.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`;
      return {
        startIso: toIsoDate(days[0]),
        endIso: toIsoDate(end),
        daysList: days,
        headingLabel: label,
      };
    }

    const firstOfMonth = new Date(year, month, 1);
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(1 - firstOfMonth.getDay());

    const days: Date[] = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      days.push(d);
    }

    return {
      startIso: toIsoDate(days[0]),
      endIso: toIsoDate(days[41]),
      daysList: days,
      headingLabel: firstOfMonth.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      }),
    };
  }, [anchorDate, mode]);

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      due_date_from: startIso,
      due_date_to: endIso,
      page_size: 100,
    };
    if (projectFilter) params.project_id = Number(projectFilter);
    if (statusFilter) params.status = [statusFilter];
    if (priorityFilter) params.priority = [priorityFilter];
    return params;
  }, [startIso, endIso, projectFilter, statusFilter, priorityFilter]);

  const { data: ticketData, isLoading } = useTickets(queryParams);

  const ticketsByDay = useMemo(() => {
    const map = new Map<string, Ticket[]>();
    (ticketData?.items ?? []).forEach((t) => {
      if (!t.due_date) return;
      const list = map.get(t.due_date) ?? [];
      list.push(t);
      map.set(t.due_date, list);
    });
    return map;
  }, [ticketData?.items]);

  function navigatePeriod(direction: -1 | 1) {
    const next = new Date(anchorDate);
    if (mode === "week") {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setMonth(next.getMonth() + direction);
    }
    setAnchorDate(next);
  }

  const todayIso = toIsoDate(new Date());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Due Date Calendar
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track upcoming deadlines and overdue tickets across monthly and
            weekly schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GoogleCalendarPanel />
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setMode("month")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                mode === "month"
                  ? "bg-[#14532D] text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setMode("week")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                mode === "week"
                  ? "bg-[#14532D] text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              Week
            </button>
          </div>
        </div>
      </div>

      {/* Filters + Period Switcher */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigatePeriod(-1)}
            className="rounded-lg border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-50"
            aria-label="Previous period"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(new Date())}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => navigatePeriod(1)}
            className="rounded-lg border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-50"
            aria-label="Next period"
          >
            <ChevronRight size={16} />
          </button>

          <div className="ml-2 flex items-center gap-2">
            <CalendarDays size={16} className="text-[#14532D]" />
            <span className="text-sm font-bold text-gray-900">
              {headingLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.key} — {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TicketStatus | "")
            }
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
          >
            <option value="">All Statuses</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TicketPriority | "")
            }
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
          >
            <option value="">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-gray-500">
            <Loader2 size={24} className="animate-spin text-[#14532D]" />
            <span className="ml-2 text-sm">Loading schedule...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
                {weekdays.map((dayName) => (
                  <div
                    key={dayName}
                    className="px-3 py-2 text-center text-xs font-bold uppercase tracking-wider text-gray-500"
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-gray-200">
                {daysList.map((dayObj) => {
                  const iso = toIsoDate(dayObj);
                  const dayTickets = ticketsByDay.get(iso) ?? [];
                  const isToday = iso === todayIso;
                  const isCurrentMonth =
                    dayObj.getMonth() === anchorDate.getMonth();

                  return (
                    <div
                      key={iso}
                      className={`p-2 ${
                        mode === "week" ? "min-h-[340px]" : "min-h-[120px]"
                      } ${
                        !isCurrentMonth && mode === "month"
                          ? "bg-gray-50/60 text-gray-400"
                          : "bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday
                              ? "bg-[#14532D] text-white"
                              : "text-gray-700"
                          }`}
                        >
                          {dayObj.getDate()}
                        </span>
                        {dayTickets.length > 0 && (
                          <span className="text-[10px] font-semibold text-gray-400">
                            {dayTickets.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 space-y-1">
                        {dayTickets
                          .slice(0, mode === "week" ? 12 : 3)
                          .map((t) => {
                            const overdue = isTicketOverdue(t);
                            const done = t.status === "Done";

                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setSelectedTicket(t)}
                                className={`flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-[11px] font-medium transition-colors ${
                                  done
                                    ? "bg-green-50 text-green-800 hover:bg-green-100"
                                    : overdue
                                      ? "bg-red-50 text-red-700 hover:bg-red-100"
                                      : "bg-sky-50 text-sky-900 hover:bg-sky-100"
                                }`}
                              >
                                {overdue && !done && (
                                  <AlertTriangle
                                    size={11}
                                    className="shrink-0"
                                  />
                                )}
                                <span className="shrink-0 font-mono text-[10px] font-bold">
                                  {t.ticket_key}
                                </span>
                                <span className="truncate">{t.title}</span>
                              </button>
                            );
                          })}
                        {mode === "month" && dayTickets.length > 3 && (
                          <button
                            type="button"
                            onClick={() => setSelectedTicket(dayTickets[3])}
                            className="w-full text-left text-[10px] font-semibold text-[#14532D] hover:underline"
                          >
                            +{dayTickets.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Ticket Quick Inspection Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-green-50 px-2 py-0.5 font-mono text-xs font-bold text-[#14532D]">
                    {selectedTicket.ticket_key}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium ${getTypeBadgeClasses(
                      selectedTicket.ticket_type,
                    )}`}
                  >
                    {selectedTicket.ticket_type}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClasses(
                      selectedTicket.status,
                    )}`}
                  >
                    {selectedTicket.status}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getPriorityBadgeClasses(
                      selectedTicket.priority,
                    )}`}
                  >
                    {selectedTicket.priority}
                  </span>
                </div>
                <h3 className="text-base font-bold text-gray-900">
                  {selectedTicket.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            {selectedTicket.description && (
              <RichTextViewer
                content={selectedTicket.description}
                className="mt-3 max-h-36 overflow-y-auto text-gray-600"
              />
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs">
              <div>
                <p className="text-gray-400">Assignee</p>
                <p className="font-semibold text-gray-800">
                  {selectedTicket.assignee_name || "Unassigned"}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Due Date</p>
                <p
                  className={`inline-flex items-center gap-1 font-semibold ${
                    isTicketOverdue(selectedTicket)
                      ? "text-red-600"
                      : "text-gray-800"
                  }`}
                >
                  <Clock size={12} />
                  {formatShortDate(selectedTicket.due_date)}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
              <Link
                href={`/dashboard/tickets/${selectedTicket.id}`}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                Open Full Ticket
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
