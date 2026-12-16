import { isAxiosError } from "axios";
import type {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@/lib/api/tickets";

export const TICKET_TYPES: TicketType[] = [
  "Epic",
  "Story",
  "Task",
  "Subtask",
  "Bug",
  "Improvement",
  "Technical Debt",
];

export const TICKET_STATUSES: TicketStatus[] = [
  "Backlog",
  "To Do",
  "In Progress",
  "In Review",
  "Testing",
  "Done",
  "Blocked",
  "Reopened",
  "Cancelled",
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  "Low",
  "Medium",
  "High",
  "Critical",
];

export function getStatusBadgeClasses(status: TicketStatus): string {
  switch (status) {
    case "Done":
      return "bg-green-100 text-green-800 border-green-200";
    case "In Progress":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "In Review":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "Testing":
      return "bg-purple-100 text-purple-800 border-purple-200";
    case "To Do":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "Blocked":
      return "bg-red-100 text-red-700 border-red-200";
    case "Reopened":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "Cancelled":
      return "bg-gray-100 text-gray-500 border-gray-200";
    case "Backlog":
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export function getPriorityBadgeClasses(priority: TicketPriority): string {
  switch (priority) {
    case "Critical":
      return "bg-red-100 text-red-700 border-red-200";
    case "High":
      return "bg-orange-100 text-orange-800 border-orange-200";
    case "Medium":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Low":
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

export function getTypeBadgeClasses(ticketType: TicketType): string {
  switch (ticketType) {
    case "Epic":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "Story":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Bug":
      return "bg-red-50 text-red-700 border-red-200";
    case "Subtask":
      return "bg-cyan-50 text-cyan-700 border-cyan-200";
    case "Improvement":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Technical Debt":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Task":
    default:
      return "bg-gray-50 text-gray-700 border-gray-200";
  }
}

export function isTicketOverdue(
  ticket: Pick<Ticket, "due_date" | "status" | "is_deleted">,
): boolean {
  if (!ticket.due_date || ticket.is_deleted) return false;
  if (ticket.status === "Done" || ticket.status === "Cancelled") return false;

  const today = new Date();
  const todayIso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  return ticket.due_date < todayIso;
}

export function formatShortDate(value: string | null): string {
  if (!value) return "Not set";
  const parsed = value.includes("T")
    ? new Date(value)
    : new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (
      typeof detail === "object" &&
      detail !== null &&
      "message" in detail &&
      typeof detail.message === "string"
    ) {
      return detail.message;
    }
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item: { msg?: string }) => item.msg)
        .filter(Boolean);
      if (messages.length > 0) return messages.join(", ");
    }
    return error.response?.data?.message || error.message || fallback;
  }

  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
