"use client";

import { useMemo, useState, type DragEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Bug,
  CheckSquare,
  ChevronRight,
  CircleAlert,
  Clock,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Wrench,
  X,
  Zap,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useSprints } from "@/components/hooks/use-sprints";
import { useTickets } from "@/components/hooks/use-tickets";
import { useUpdateTicket } from "@/components/hooks/use-ticket-mutations";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import type { Ticket, TicketStatus, TicketType } from "@/lib/api/tickets";

const CORE_COLUMNS: TicketStatus[] = [
  "To Do",
  "In Progress",
  "In Review",
  "Testing",
  "Done",
];

const ALL_COLUMNS: TicketStatus[] = [
  "Backlog",
  "To Do",
  "In Progress",
  "In Review",
  "Testing",
  "Blocked",
  "Reopened",
  "Done",
  "Cancelled",
];

function getColumnHeaderAccent(status: TicketStatus): string {
  switch (status) {
    case "To Do":
      return "border-t-sky-500";
    case "In Progress":
      return "border-t-blue-600";
    case "In Review":
      return "border-t-indigo-600";
    case "Testing":
      return "border-t-purple-600";
    case "Done":
      return "border-t-green-600";
    case "Blocked":
      return "border-t-red-600";
    case "Reopened":
      return "border-t-amber-500";
    case "Cancelled":
      return "border-t-gray-400";
    case "Backlog":
    default:
      return "border-t-slate-400";
  }
}

function getTicketTypeIcon(ticketType: TicketType) {
  switch (ticketType) {
    case "Epic":
      return <Zap size={13} className="text-purple-600" />;
    case "Story":
      return <Bookmark size={13} className="text-emerald-600" />;
    case "Bug":
      return <Bug size={13} className="text-red-600" />;
    case "Subtask":
      return <Layers size={13} className="text-cyan-600" />;
    case "Improvement":
      return <Sparkles size={13} className="text-blue-600" />;
    case "Technical Debt":
      return <Wrench size={13} className="text-amber-600" />;
    case "Task":
    default:
      return <CheckSquare size={13} className="text-sky-600" />;
  }
}

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface TicketKanbanBoardProps {
  projectIdFilter?: number;
  onCreateTicket?: () => void;
  canCreateTicket?: boolean;
}

export function TicketKanbanBoard({
  projectIdFilter,
  onCreateTicket,
  canCreateTicket = false,
}: TicketKanbanBoardProps) {
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const updateTicket = useUpdateTicket();

  const [boardSearch, setBoardSearch] = useState("");
  const [sprintFilter, setSprintFilter] = useState<string>("all");
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number | null>(
    null,
  );
  const [onlyMyWork, setOnlyMyWork] = useState(false);
  const [showAllColumns, setShowAllColumns] = useState(false);

  const [draggingTicketId, setDraggingTicketId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TicketStatus | null>(
    null,
  );
  const [movingTicketId, setMovingTicketId] = useState<number | null>(null);
  const [transitionError, setTransitionError] = useState("");
  const [transitionSuccess, setTransitionSuccess] = useState("");

  const { data: sprints = [] } = useSprints(
    projectIdFilter ? { project_id: projectIdFilter } : {},
  );

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      page_size: 100,
      sort_by: "updated_at" as const,
      sort_order: "desc" as const,
    };
    if (projectIdFilter) params.project_id = projectIdFilter;
    if (boardSearch.trim()) params.search = boardSearch.trim();
    if (sprintFilter === "backlog") {
      params.backlog_only = true;
    } else if (sprintFilter !== "all") {
      params.sprint_id = Number(sprintFilter);
    }
    if (onlyMyWork && currentUserId) {
      params.assignee_id = currentUserId;
    } else if (selectedAssigneeId) {
      params.assignee_id = selectedAssigneeId;
    }
    return params;
  }, [
    projectIdFilter,
    boardSearch,
    sprintFilter,
    onlyMyWork,
    selectedAssigneeId,
    currentUserId,
  ]);

  const { data: ticketData, isLoading, isFetching } = useTickets(queryParams);
  const tickets = useMemo(() => ticketData?.items ?? [], [ticketData?.items]);

  // Unique assignees for Jira-like quick avatar filter bar
  const assigneeAvatars = useMemo(() => {
    const map = new Map<number, string>();
    tickets.forEach((t) => {
      if (t.assignee_id && t.assignee_name) {
        map.set(t.assignee_id, t.assignee_name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [tickets]);

  const columns = showAllColumns ? ALL_COLUMNS : CORE_COLUMNS;

  const ticketsByColumn = useMemo(() => {
    const grouped = new Map<TicketStatus, Ticket[]>();
    columns.forEach((col) => grouped.set(col, []));
    tickets.forEach((t) => {
      const col = grouped.get(t.status);
      if (col) col.push(t);
    });
    return grouped;
  }, [tickets, columns]);

  async function moveTicketToStatus(ticket: Ticket, targetStatus: TicketStatus) {
    if (ticket.status === targetStatus) return;

    setTransitionError("");
    setTransitionSuccess("");
    setMovingTicketId(ticket.id);

    try {
      await updateTicket.mutateAsync({
        ticketId: ticket.id,
        data: { status: targetStatus },
      });
      setTransitionSuccess(
        `Moved ${ticket.ticket_key} from ${ticket.status} to ${targetStatus}.`,
      );
    } catch (err) {
      // Per Sprint 3 rule: never leave card moved visually; keep prior column & show exact server rejection
      setTransitionError(
        extractApiErrorMessage(
          err,
          `Cannot move ${ticket.ticket_key} from ${ticket.status} to ${targetStatus}.`,
        ),
      );
    } finally {
      setMovingTicketId(null);
    }
  }

  function handleDragStart(event: DragEvent<HTMLDivElement>, ticket: Ticket) {
    setDraggingTicketId(ticket.id);
    event.dataTransfer.setData("text/plain", String(ticket.id));
    event.dataTransfer.effectAllowed = "move";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, targetStatus: TicketStatus) {
    event.preventDefault();
    const rawId = event.dataTransfer.getData("text/plain");
    const droppedId = Number(rawId) || draggingTicketId;
    setDraggingTicketId(null);
    setDragOverStatus(null);

    if (!droppedId) return;
    const draggedTicket = tickets.find((t) => t.id === droppedId);
    if (!draggedTicket) return;

    moveTicketToStatus(draggedTicket, targetStatus);
  }

  return (
    <div className="space-y-4">
      {/* Jira-Style Board Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Board search */}
          <div className="relative w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={boardSearch}
              onChange={(e) => setBoardSearch(e.target.value)}
              placeholder="Search this board..."
              className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          {/* Assignee avatar stack (Jira quick filters) */}
          {assigneeAvatars.length > 0 && (
            <div className="flex items-center -space-x-1.5 pl-1">
              {assigneeAvatars.slice(0, 6).map((person) => {
                const active = selectedAssigneeId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    title={`Filter by ${person.name}`}
                    onClick={() => {
                      setOnlyMyWork(false);
                      setSelectedAssigneeId(active ? null : person.id);
                    }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-transform hover:z-10 hover:scale-105 ${
                      active
                        ? "z-10 border-[#14532D] bg-[#14532D] text-white ring-2 ring-green-200"
                        : "border-white bg-green-100 text-[#14532D]"
                    }`}
                  >
                    {getInitials(person.name)}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedAssigneeId(null);
              setOnlyMyWork((prev) => !prev);
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              onlyMyWork
                ? "border-[#14532D] bg-green-50 text-[#14532D]"
                : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            Only My Issues
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isFetching && !isLoading && (
            <Loader2 size={14} className="animate-spin text-gray-400" />
          )}

          {/* Sprint filter */}
          <select
            value={sprintFilter}
            onChange={(e) => setSprintFilter(e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-[#14532D]"
          >
            <option value="all">All Sprints &amp; Backlog</option>
            <option value="backlog">Backlog Only</option>
            {sprints.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name} ({sp.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowAllColumns((prev) => !prev)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              showAllColumns
                ? "border-[#14532D] bg-green-50 text-[#14532D]"
                : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {showAllColumns ? "Core 5 Columns" : "All 9 Statuses"}
          </button>

          {canCreateTicket && onCreateTicket && (
            <button
              type="button"
              onClick={onCreateTicket}
              className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              <Plus size={14} />
              Create
            </button>
          )}
        </div>
      </div>

      {/* Transition Feedback Banners */}
      {transitionError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          <div className="flex items-center gap-2">
            <CircleAlert size={15} className="shrink-0" />
            <span>{transitionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setTransitionError("")}
            aria-label="Dismiss transition error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {transitionSuccess && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-green-800">
          <span>{transitionSuccess}</span>
          <button
            type="button"
            onClick={() => setTransitionSuccess("")}
            aria-label="Dismiss transition notice"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Kanban Columns */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-20 text-gray-500">
          <Loader2 size={24} className="animate-spin text-[#14532D]" />
          <span className="ml-2 text-sm">Loading Kanban board...</span>
        </div>
      ) : (
        <div className="h-[calc(100vh-280px)] min-h-[380px] overflow-x-auto overflow-y-hidden pb-2">
          <div
            className={`grid h-full gap-3 ${
              showAllColumns ? "min-w-[1950px] grid-cols-9" : "min-w-[1050px] grid-cols-5"
            }`}
          >
            {columns.map((columnStatus) => {
              const colTickets = ticketsByColumn.get(columnStatus) ?? [];
              const isDropTarget = dragOverStatus === columnStatus;

              return (
                <div
                  key={columnStatus}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (dragOverStatus !== columnStatus) {
                      setDragOverStatus(columnStatus);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === columnStatus) {
                      setDragOverStatus(null);
                    }
                  }}
                  onDrop={(event) => handleDrop(event, columnStatus)}
                  className={`flex h-full min-h-0 flex-col rounded-xl border border-t-4 bg-gray-50/90 transition-colors ${getColumnHeaderAccent(
                    columnStatus,
                  )} ${
                    isDropTarget
                      ? "border-[#14532D] bg-green-50/40 ring-2 ring-[#14532D]/30"
                      : "border-gray-200"
                  }`}
                >
                  {/* Column Header */}
                  <div className="flex shrink-0 items-center justify-between px-3 py-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-600">
                      {columnStatus}
                    </span>
                    <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-[11px] font-bold text-gray-700">
                      {colTickets.length}
                    </span>
                  </div>

                  {/* Cards Stack */}
                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2 pb-3">
                    {colTickets.length === 0 ? (
                      <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-gray-200 text-[11px] text-gray-400">
                        Drop ticket here
                      </div>
                    ) : (
                      colTickets.map((ticket) => {
                        const overdue = isTicketOverdue(ticket);
                        const isMoving = movingTicketId === ticket.id;
                        const isDragging = draggingTicketId === ticket.id;

                        return (
                          <div
                            key={ticket.id}
                            draggable={!isMoving}
                            onDragStart={(e) => handleDragStart(e, ticket)}
                            onDragEnd={() => {
                              setDraggingTicketId(null);
                              setDragOverStatus(null);
                            }}
                            className={`group rounded-lg border border-gray-200 bg-white p-3 shadow-xs transition-all hover:border-gray-300 hover:bg-gray-50/30 ${
                              isDragging ? "opacity-50" : "cursor-grab active:cursor-grabbing"
                            }`}
                          >
                            {/* Title */}
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="line-clamp-2 text-[13px] font-semibold leading-snug text-gray-900 hover:text-[#14532D]"
                            >
                              {ticket.title}
                            </Link>

                            {/* Sprint / Labels Chips */}
                            {(ticket.sprint_name || ticket.labels.length > 0) && (
                              <div className="mt-2 flex flex-wrap items-center gap-1">
                                {ticket.sprint_name && (
                                  <span className="rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D]">
                                    {ticket.sprint_name}
                                  </span>
                                )}
                                {ticket.labels.slice(0, 2).map((lbl) => (
                                  <span
                                    key={lbl.id}
                                    className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600"
                                  >
                                    {lbl.name}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Jira Footer: Type Icon + Key + Priority + Due + Assignee Avatar */}
                            <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span title={ticket.ticket_type}>
                                  {getTicketTypeIcon(ticket.ticket_type)}
                                </span>
                                <Link
                                  href={`/dashboard/tickets/${ticket.id}`}
                                  className="font-mono text-[11px] font-semibold text-gray-500 hover:text-[#14532D]"
                                >
                                  {ticket.ticket_key}
                                </Link>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getPriorityBadgeClasses(
                                    ticket.priority,
                                  )}`}
                                >
                                  {ticket.priority}
                                </span>
                                {ticket.due_date && (
                                  <span
                                    className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium ${
                                      overdue
                                        ? "bg-red-50 text-red-700"
                                        : "text-gray-400"
                                    }`}
                                  >
                                    {overdue ? (
                                      <AlertTriangle size={10} />
                                    ) : (
                                      <Clock size={10} />
                                    )}
                                    {formatShortDate(ticket.due_date)}
                                  </span>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                {isMoving && (
                                  <Loader2
                                    size={12}
                                    className="animate-spin text-[#14532D]"
                                  />
                                )}
                                <div
                                  title={
                                    ticket.assignee_name || "Unassigned"
                                  }
                                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                                    ticket.assignee_name
                                      ? "bg-[#14532D] text-white"
                                      : "border border-dashed border-gray-300 bg-gray-50 text-gray-400"
                                  }`}
                                >
                                  {getInitials(ticket.assignee_name)}
                                </div>
                              </div>
                            </div>

                            {/* Quick Accessible Move Next Hint */}
                            <div className="mt-2 hidden items-center justify-end border-t border-gray-100 pt-1.5 group-hover:flex">
                              <Link
                                href={`/dashboard/tickets/${ticket.id}`}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#14532D] hover:underline"
                              >
                                Open Details <ChevronRight size={11} />
                              </Link>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
