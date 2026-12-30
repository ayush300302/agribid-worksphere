"use client";

import Link from "next/link";
import { Clock, X } from "lucide-react";
import {
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import type { Ticket } from "@/types/calendar.types";

interface CalendarTicketModalProps {
  ticket: Ticket;
  onClose: () => void;
}

export function CalendarTicketModal({
  ticket,
  onClose,
}: CalendarTicketModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-green-50 px-2 py-0.5 font-mono text-xs font-bold text-[#14532D]">
                {ticket.ticket_key}
              </span>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-medium ${getTypeBadgeClasses(
                  ticket.ticket_type,
                )}`}
              >
                {ticket.ticket_type}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClasses(
                  ticket.status,
                )}`}
              >
                {ticket.status}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getPriorityBadgeClasses(
                  ticket.priority,
                )}`}
              >
                {ticket.priority}
              </span>
            </div>
            <h3 className="text-base font-bold text-gray-900">
              {ticket.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        {ticket.description && (
          <RichTextViewer
            content={ticket.description}
            className="mt-3 max-h-36 overflow-y-auto text-gray-600"
          />
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs">
          <div>
            <p className="text-gray-400">Assignee</p>
            <p className="font-semibold text-gray-800">
              {ticket.assignee_name || "Unassigned"}
            </p>
          </div>
          <div>
            <p className="text-gray-400">Due Date</p>
            <p
              className={`inline-flex items-center gap-1 font-semibold ${
                isTicketOverdue(ticket) ? "text-red-600" : "text-gray-800"
              }`}
            >
              <Clock size={12} />
              {formatShortDate(ticket.due_date)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            Close
          </button>
          <Link
            href={`/dashboard/tickets/${ticket.id}`}
            className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
          >
            Open Full Ticket
          </Link>
        </div>
      </div>
    </div>
  );
}
