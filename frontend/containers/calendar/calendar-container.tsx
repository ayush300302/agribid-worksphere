"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { CalendarGrid } from "@/components/calendar/calendar-grid";
import { CalendarTicketModal } from "@/components/calendar/calendar-ticket-modal";
import { GoogleCalendarPanel } from "@/components/calendar/google-calendar-panel";
import { useProjects } from "@/components/hooks/use-projects";
import { useTickets } from "@/components/hooks/use-tickets";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/components/tickets/ticket-badges";
import type {
  CalendarMode,
  Ticket,
  TicketPriority,
  TicketStatus,
} from "@/types/calendar.types";

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CalendarContainer() {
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

  return (
    <div className="space-y-6">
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

      <CalendarGrid
        mode={mode}
        anchorDate={anchorDate}
        todayIso={todayIso}
        daysList={daysList}
        ticketsByDay={ticketsByDay}
        isLoading={isLoading}
        toIsoDate={toIsoDate}
        onSelectTicket={setSelectedTicket}
      />

      {selectedTicket && (
        <CalendarTicketModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
        />
      )}
    </div>
  );
}
