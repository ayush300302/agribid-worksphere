"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  Loader2,
  Ticket as TicketIcon,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useTickets } from "@/components/hooks/use-tickets";
import {
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import type { TicketStatus } from "@/lib/api/tickets";

export default function MyWorkPage() {
  const { data: currentUser } = useCurrentUser();
  const userId = currentUser?.id;
  const role = currentUser?.role ?? "";
  const isTester = role === "Tester";

  const [statusFilter, setStatusFilter] = useState<"open" | "all" | TicketStatus>(
    "open",
  );

  const queryParams = useMemo(() => {
    const base: Record<string, unknown> = {
      sort_by: "due_date" as const,
      sort_order: "asc" as const,
      page_size: 100,
    };
    if (isTester && userId) {
      base.tester_id = userId;
    } else if (role === "Developer" && userId) {
      base.assignee_id = userId;
    }
    if (statusFilter !== "open" && statusFilter !== "all") {
      base.status = [statusFilter];
    }
    return base;
  }, [isTester, role, userId, statusFilter]);

  const { data, isLoading } = useTickets(queryParams, Boolean(userId));

  const visibleTickets = useMemo(() => {
    const items = data?.items ?? [];
    if (statusFilter === "open") {
      return items.filter(
        (t) => t.status !== "Done" && t.status !== "Cancelled",
      );
    }
    return items;
  }, [data?.items, statusFilter]);

  const overdueCount = visibleTickets.filter((t) => isTicketOverdue(t)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            My Work
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {isTester
              ? "Tickets assigned to you for QA verification and testing."
              : role === "Developer"
                ? "Your personal development queue prioritized by due date."
                : "Active work queue across your accessible projects."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("open")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              statusFilter === "open"
                ? "bg-[#14532D] text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            Active Queue
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("In Progress")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              statusFilter === "In Progress"
                ? "bg-[#14532D] text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            In Progress
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("Testing")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              statusFilter === "Testing"
                ? "bg-[#14532D] text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            Testing
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              statusFilter === "all"
                ? "bg-[#14532D] text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            All Assigned
          </button>
        </div>
      </div>

      {/* Quick summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 text-[#14532D]">
            <BriefcaseBusiness size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500">Shown Items</p>
            <p className="text-xl font-bold text-gray-900">
              {visibleTickets.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <AlertTriangle size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500">Overdue</p>
            <p className="text-xl font-bold text-red-600">{overdueCount}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500">Completed in Feed</p>
            <p className="text-xl font-bold text-gray-900">
              {visibleTickets.filter((t) => t.status === "Done").length}
            </p>
          </div>
        </div>
      </div>

      {/* Ticket cards */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-gray-500">
            <Loader2 size={24} className="animate-spin text-[#14532D]" />
            <span className="ml-2 text-sm">Loading your work queue...</span>
          </div>
        ) : visibleTickets.length === 0 ? (
          <div className="py-16 text-center">
            <TicketIcon size={28} className="mx-auto text-gray-300" />
            <p className="mt-2 text-sm font-medium text-gray-700">
              No tickets match this queue filter.
            </p>
            <Link
              href="/dashboard/tickets"
              className="mt-3 inline-block text-xs font-semibold text-[#14532D] hover:underline"
            >
              Browse all tickets →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {visibleTickets.map((ticket) => {
              const overdue = isTicketOverdue(ticket);
              return (
                <Link
                  key={ticket.id}
                  href={`/dashboard/tickets/${ticket.id}`}
                  className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-gray-50/80 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#14532D]">
                        {ticket.ticket_key}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-medium ${getTypeBadgeClasses(
                          ticket.ticket_type,
                        )}`}
                      >
                        {ticket.ticket_type}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getPriorityBadgeClasses(
                          ticket.priority,
                        )}`}
                      >
                        {ticket.priority}
                      </span>
                      {ticket.sprint_name && (
                        <span className="rounded bg-green-50 px-2 py-0.5 text-[10px] font-medium text-[#14532D]">
                          {ticket.sprint_name}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {ticket.title}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    {ticket.due_date && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          overdue ? "text-red-600" : "text-gray-500"
                        }`}
                      >
                        {overdue ? (
                          <AlertTriangle size={12} />
                        ) : (
                          <Clock size={12} />
                        )}
                        {formatShortDate(ticket.due_date)}
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                        ticket.status,
                      )}`}
                    >
                      {ticket.status}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
