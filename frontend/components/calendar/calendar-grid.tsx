"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { isTicketOverdue } from "@/components/tickets/ticket-badges";
import type { CalendarMode, Ticket } from "@/types/calendar.types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface CalendarGridProps {
  mode: CalendarMode;
  anchorDate: Date;
  todayIso: string;
  daysList: Date[];
  ticketsByDay: Map<string, Ticket[]>;
  isLoading: boolean;
  toIsoDate: (d: Date) => string;
  onSelectTicket: (ticket: Ticket) => void;
}

export function CalendarGrid({
  mode,
  anchorDate,
  todayIso,
  daysList,
  ticketsByDay,
  isLoading,
  toIsoDate,
  onSelectTicket,
}: CalendarGridProps) {
  return (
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
              {WEEKDAYS.map((dayName) => (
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
                              onClick={() => onSelectTicket(t)}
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
                          onClick={() => onSelectTicket(dayTickets[3])}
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
  );
}
