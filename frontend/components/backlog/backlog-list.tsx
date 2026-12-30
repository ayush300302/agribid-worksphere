"use client";

import Link from "next/link";
import { ListTodo, Loader2, Plus } from "lucide-react";
import {
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
} from "@/components/tickets/ticket-badges";
import type { Sprint, Ticket } from "@/types/backlog.types";

interface BacklogListProps {
  tickets: Ticket[];
  isLoading: boolean;
  isAdminOrPM: boolean;
  isAssigning: boolean;
  openSprintsByProject: Map<number, Sprint[]>;
  selectedSprintByTicket: Record<number, string>;
  onSelectSprint: (ticketId: number, sprintId: string) => void;
  onAssignToSprint: (ticketId: number, ticketKey: string) => void;
}

export function BacklogList({
  tickets,
  isLoading,
  isAdminOrPM,
  isAssigning,
  openSprintsByProject,
  selectedSprintByTicket,
  onSelectSprint,
  onAssignToSprint,
}: BacklogListProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-gray-500">
          <Loader2 size={24} className="animate-spin text-[#14532D]" />
          <span className="ml-2 text-sm">Loading backlog...</span>
        </div>
      ) : tickets.length === 0 ? (
        <div className="py-16 text-center">
          <ListTodo size={28} className="mx-auto text-gray-300" />
          <p className="mt-2 text-sm font-medium text-gray-700">
            Backlog is clear!
          </p>
          <p className="mt-1 text-xs text-gray-500">
            All tickets matching your filters are already scheduled in sprints.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {tickets.map((ticket) => {
            const projectSprints =
              openSprintsByProject.get(ticket.project_id) ?? [];
            const selectedSprint = selectedSprintByTicket[ticket.id] ?? "";

            return (
              <div
                key={ticket.id}
                className="flex flex-col justify-between gap-3 p-4 hover:bg-gray-50/70 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/tickets/${ticket.id}`}
                      className="font-mono text-xs font-bold text-[#14532D] hover:underline"
                    >
                      {ticket.ticket_key}
                    </Link>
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
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClasses(
                        ticket.status,
                      )}`}
                    >
                      {ticket.status}
                    </span>
                  </div>
                  <Link
                    href={`/dashboard/tickets/${ticket.id}`}
                    className="block truncate text-sm font-semibold text-gray-900 hover:text-[#14532D]"
                  >
                    {ticket.title}
                  </Link>
                  <p className="text-xs text-gray-500">
                    Assignee: {ticket.assignee_name || "Unassigned"} · Due:{" "}
                    {formatShortDate(ticket.due_date)}
                  </p>
                </div>

                {isAdminOrPM && (
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={selectedSprint}
                      onChange={(e) =>
                        onSelectSprint(ticket.id, e.target.value)
                      }
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                    >
                      <option value="">
                        {projectSprints.length === 0
                          ? "No open sprint in project"
                          : "Select sprint..."}
                      </option>
                      {projectSprints.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.status})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={!selectedSprint || isAssigning}
                      onClick={() =>
                        onAssignToSprint(ticket.id, ticket.ticket_key)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus size={13} />
                      Add to Sprint
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
