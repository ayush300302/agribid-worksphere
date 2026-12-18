"use client";

import { useMemo, useState, type DragEvent } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  CircleAlert,
  CircleDashed,
  Clock3,
  Eye,
  FlaskConical,
  GitBranch,
  Hexagon,
  Layers,
  Loader2,
  MessageSquare,
  Minus,
  Paperclip,
  PauseCircle,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
  Users,
  UserX,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useSprints } from "@/components/hooks/use-sprints";
import { useTickets } from "@/components/hooks/use-tickets";
import { useUpdateTicket } from "@/components/hooks/use-ticket-mutations";
import {
  TICKET_PRIORITIES,
  extractApiErrorMessage,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { stripHtmlToPlainText } from "@/components/ui/rich-text-editor";
import type {
  Ticket,
  TicketPriority,
  TicketSortBy,
  TicketStatus,
} from "@/lib/api/tickets";

const CORE_COLUMNS: TicketStatus[] = [
  "Backlog",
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

const LABEL_PALETTES = [
  "bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  "bg-violet-50 text-violet-700 border-violet-200/70 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
];

const AVATAR_TONES = [
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-violet-600 text-white",
  "bg-amber-600 text-white",
  "bg-rose-600 text-white",
  "bg-teal-600 text-white",
];

function getLabelPillClasses(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % LABEL_PALETTES.length;
  }
  return LABEL_PALETTES[Math.abs(hash) % LABEL_PALETTES.length];
}

function getAvatarTone(userId: number | null): string {
  if (!userId) return "bg-gray-200 text-gray-500";
  return AVATAR_TONES[Math.abs(userId) % AVATAR_TONES.length];
}

function formatCompactDate(value: string | null): string {
  if (!value) return "";
  const parsed = value.includes("T")
    ? new Date(value)
    : new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function renderStatusIcon(status: TicketStatus, size = 14) {
  switch (status) {
    case "Backlog":
      return <CircleDashed size={size} className="text-slate-400" />;
    case "To Do":
      return <Circle size={size} className="text-sky-500" />;
    case "In Progress":
      return <Clock3 size={size} className="text-amber-500" />;
    case "In Review":
      return <Eye size={size} className="text-indigo-500" />;
    case "Testing":
      return <FlaskConical size={size} className="text-purple-500" />;
    case "Done":
      return <CheckCircle2 size={size} className="text-emerald-600" />;
    case "Blocked":
      return <PauseCircle size={size} className="text-rose-500" />;
    case "Reopened":
      return <RotateCcw size={size} className="text-orange-500" />;
    case "Cancelled":
    default:
      return <Ban size={size} className="text-gray-400" />;
  }
}

function renderPriorityIcon(priority: TicketPriority, size = 14) {
  switch (priority) {
    case "Critical":
      return <Sparkles size={size} className="text-pink-500" />;
    case "High":
      return <CircleAlert size={size} className="text-red-500" />;
    case "Medium":
      return <Hexagon size={size} className="text-sky-500" />;
    case "Low":
    default:
      return <Minus size={size} className="text-slate-400" />;
  }
}

interface TicketKanbanBoardProps {
  projectIdFilter?: number;
  onCreateTicket?: (initialStatus?: TicketStatus) => void;
  canCreateTicket?: boolean;
  githubLinkedTicketIds?: Set<number>;
}

export function TicketKanbanBoard({
  projectIdFilter,
  onCreateTicket,
  canCreateTicket = false,
  githubLinkedTicketIds,
}: TicketKanbanBoardProps) {
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const updateTicket = useUpdateTicket();

  const [boardSearch, setBoardSearch] = useState("");
  const [sprintFilter, setSprintFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "">("");
  const [assigneeMode, setAssigneeMode] = useState<
    "all" | "me" | "unassigned" | "user"
  >("all");
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number | null>(
    null,
  );
  const [sortBy, setSortBy] = useState<TicketSortBy>("updated_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showAllColumns, setShowAllColumns] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const [draggingTicketId, setDraggingTicketId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TicketStatus | null>(
    null,
  );
  const [movingTicketId, setMovingTicketId] = useState<number | null>(null);
  const [transitionError, setTransitionError] = useState("");

  const { data: sprints = [] } = useSprints(
    projectIdFilter ? { project_id: projectIdFilter } : {},
  );

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      page_size: 100,
      sort_by: sortBy,
      sort_order: sortOrder,
    };
    if (projectIdFilter) params.project_id = projectIdFilter;
    if (boardSearch.trim()) params.search = boardSearch.trim();
    if (priorityFilter) params.priority = [priorityFilter];

    if (sprintFilter === "backlog") {
      params.backlog_only = true;
    } else if (sprintFilter !== "all") {
      params.sprint_id = Number(sprintFilter);
    }

    if (assigneeMode === "me" && currentUserId) {
      params.assignee_id = currentUserId;
    } else if (assigneeMode === "unassigned") {
      params.unassigned = true;
    } else if (assigneeMode === "user" && selectedAssigneeId) {
      params.assignee_id = selectedAssigneeId;
    }
    return params;
  }, [
    projectIdFilter,
    boardSearch,
    priorityFilter,
    sprintFilter,
    assigneeMode,
    selectedAssigneeId,
    currentUserId,
    sortBy,
    sortOrder,
  ]);

  const { data: ticketData, isLoading, isFetching } = useTickets(queryParams);
  const tickets = useMemo(() => ticketData?.items ?? [], [ticketData?.items]);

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

  const activeFilterCount =
    (priorityFilter ? 1 : 0) +
    (assigneeMode !== "all" ? 1 : 0) +
    (sprintFilter !== "all" ? 1 : 0) +
    (boardSearch.trim() ? 1 : 0);

  function clearAllFilters() {
    setBoardSearch("");
    setPriorityFilter("");
    setAssigneeMode("all");
    setSelectedAssigneeId(null);
    setSprintFilter("all");
  }

  async function moveTicketToStatus(ticket: Ticket, targetStatus: TicketStatus) {
    if (ticket.status === targetStatus) return;

    setTransitionError("");
    setMovingTicketId(ticket.id);

    try {
      await updateTicket.mutateAsync({
        ticketId: ticket.id,
        data: { status: targetStatus },
      });
      toast.success(`Moved ${ticket.ticket_key} to ${targetStatus}`);
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        `Cannot move ${ticket.ticket_key} from ${ticket.status} to ${targetStatus}.`,
      );
      setTransitionError(message);
      toast.error(message);
    } finally {
      setMovingTicketId(null);
    }
  }

  function handleDragStart(event: DragEvent<HTMLDivElement>, ticket: Ticket) {
    setDraggingTicketId(ticket.id);
    event.dataTransfer.setData("text/plain", String(ticket.id));
    event.dataTransfer.effectAllowed = "move";
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>,
    targetStatus: TicketStatus,
  ) {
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
    <div className="space-y-3">
      {/* Square UI Compact Toolbar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-gray-200/90 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Popover */}
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger
              type="button"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeFilterCount > 0
                  ? "border-[#14532D]/40 bg-green-50 text-[#14532D]"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <SlidersHorizontal size={13} />
              Filter
              {activeFilterCount > 0 && (
                <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#14532D] px-1 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-64 border border-gray-200 bg-white p-2 shadow-lg"
            >
              <div className="space-y-2.5">
                {/* Priority section */}
                <div>
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-gray-500">
                    <Layers size={12} />
                    Priority
                  </div>
                  <div className="mt-0.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setPriorityFilter("")}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Layers size={13} className="text-gray-400" />
                        All priorities
                      </span>
                      {priorityFilter === "" && (
                        <Check size={13} className="text-[#14532D]" />
                      )}
                    </button>
                    {TICKET_PRIORITIES.slice()
                      .reverse()
                      .map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPriorityFilter(p)}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                        >
                          <span className="inline-flex items-center gap-2">
                            {renderPriorityIcon(p, 13)}
                            {p === "Critical" ? "Critical / Urgent" : p}
                          </span>
                          {priorityFilter === p && (
                            <Check size={13} className="text-[#14532D]" />
                          )}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="h-px bg-gray-100" />

                {/* Assignee section */}
                <div>
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-gray-500">
                    <Users size={12} />
                    Assignee
                  </div>
                  <div className="mt-0.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAssigneeMode("all");
                        setSelectedAssigneeId(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Users size={13} className="text-gray-400" />
                        All assignees
                      </span>
                      {assigneeMode === "all" && (
                        <Check size={13} className="text-[#14532D]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAssigneeMode("me");
                        setSelectedAssigneeId(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                    >
                      <span className="inline-flex items-center gap-2">
                        <UserIcon size={13} className="text-gray-400" />
                        Assigned to me
                      </span>
                      {assigneeMode === "me" && (
                        <Check size={13} className="text-[#14532D]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAssigneeMode("unassigned");
                        setSelectedAssigneeId(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                    >
                      <span className="inline-flex items-center gap-2">
                        <UserX size={13} className="text-gray-400" />
                        Unassigned
                      </span>
                      {assigneeMode === "unassigned" && (
                        <Check size={13} className="text-[#14532D]" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="h-px bg-gray-100" />

                <button
                  type="button"
                  onClick={() => {
                    clearAllFilters();
                    setFilterOpen(false);
                  }}
                  className="w-full rounded-lg border border-gray-200 py-1.5 text-center text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Clear all filters
                </button>
              </div>
            </PopoverContent>
          </Popover>

          {/* Sort Popover */}
          <Popover open={sortOpen} onOpenChange={setSortOpen}>
            <PopoverTrigger
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <ArrowUpDown size={13} />
              Sort
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-52 border border-gray-200 bg-white p-1.5 shadow-lg"
            >
              {[
                {
                  label: "Recently Updated",
                  by: "updated_at" as const,
                  order: "desc" as const,
                },
                {
                  label: "Newest Created",
                  by: "created_at" as const,
                  order: "desc" as const,
                },
                {
                  label: "Due Date (Earliest)",
                  by: "due_date" as const,
                  order: "asc" as const,
                },
                {
                  label: "Highest Priority",
                  by: "priority" as const,
                  order: "desc" as const,
                },
              ].map((opt) => {
                const active = sortBy === opt.by && sortOrder === opt.order;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.by);
                      setSortOrder(opt.order);
                      setSortOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                  >
                    <span>{opt.label}</span>
                    {active && <Check size={13} className="text-[#14532D]" />}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          {/* Compact board search */}
          <div className="relative w-48 sm:w-56">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={boardSearch}
              onChange={(e) => setBoardSearch(e.target.value)}
              placeholder="Search board..."
              className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-2.5 text-xs text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          {/* Quick assignee avatar stack */}
          {assigneeAvatars.length > 0 && (
            <div className="hidden items-center -space-x-1.5 pl-1 sm:flex">
              {assigneeAvatars.slice(0, 5).map((person) => {
                const active =
                  assigneeMode === "user" && selectedAssigneeId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    title={`Filter by ${person.name}`}
                    onClick={() => {
                      if (active) {
                        setAssigneeMode("all");
                        setSelectedAssigneeId(null);
                      } else {
                        setAssigneeMode("user");
                        setSelectedAssigneeId(person.id);
                      }
                    }}
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[9px] font-bold transition-transform hover:z-10 hover:scale-105 ${
                      active
                        ? "z-10 border-[#14532D] ring-2 ring-green-200 " +
                          getAvatarTone(person.id)
                        : "border-white " + getAvatarTone(person.id)
                    }`}
                  >
                    {getInitials(person.name)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right group */}
        <div className="flex flex-wrap items-center gap-2">
          {isFetching && !isLoading && (
            <Loader2 size={13} className="animate-spin text-gray-400" />
          )}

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
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showAllColumns
                ? "border-[#14532D]/40 bg-green-50 text-[#14532D]"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {showAllColumns ? "Core 6 Columns" : "All 9 Statuses"}
          </button>

          {canCreateTicket && onCreateTicket && (
            <button
              type="button"
              onClick={() => onCreateTicket("To Do")}
              className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              <Plus size={13} />
              Request task
            </button>
          )}
        </div>
      </div>

      {/* Inline Transition Error Banner */}
      {transitionError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
          <div className="flex items-center gap-2">
            <CircleAlert size={14} className="shrink-0" />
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

      {/* Square UI Kanban Columns */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-20 text-gray-500">
          <Loader2 size={22} className="animate-spin text-[#14532D]" />
          <span className="ml-2 text-sm">Loading Kanban board...</span>
        </div>
      ) : (
        <div className="h-[calc(100vh-255px)] min-h-[420px] overflow-x-auto overflow-y-hidden pb-2">
          <div
            className={`grid h-full gap-3 ${
              showAllColumns
                ? "min-w-[2350px] grid-cols-9"
                : "min-w-[1560px] grid-cols-6"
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
                  className={`flex h-full min-h-0 flex-col rounded-xl border transition-colors ${
                    isDropTarget
                      ? "border-[#14532D] bg-green-50/50 ring-2 ring-[#14532D]/20 dark:bg-green-950/30"
                      : "border-gray-200/80 bg-[#F7F8FA] dark:border-gray-800 dark:bg-gray-900/50"
                  }`}
                >
                  {/* Column Header (Square UI style) */}
                  <div className="flex shrink-0 items-center justify-between px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      {renderStatusIcon(columnStatus, 14)}
                      <span className="text-[12.5px] font-semibold text-gray-800">
                        {columnStatus}
                      </span>
                      <span className="rounded-md bg-gray-200/70 px-1.5 py-0.5 text-[10.5px] font-semibold text-gray-600">
                        {colTickets.length}
                      </span>
                    </div>

                    {canCreateTicket && onCreateTicket && (
                      <button
                        type="button"
                        title={`Add task in ${columnStatus}`}
                        onClick={() => onCreateTicket(columnStatus)}
                        className="rounded p-1 text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-700"
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>

                  {/* Cards Stack */}
                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2 pb-2">
                    {colTickets.length === 0 ? (
                      <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-gray-200 text-[11px] text-gray-400">
                        Drop ticket here
                      </div>
                    ) : (
                      colTickets.map((ticket) => {
                        const overdue = isTicketOverdue(ticket);
                        const isMoving = movingTicketId === ticket.id;
                        const isDragging = draggingTicketId === ticket.id;
                        const summary = stripHtmlToPlainText(
                          ticket.description,
                        );
                        const commentsCount = ticket.comments_count ?? 0;
                        const attachmentsCount = ticket.attachments_count ?? 0;

                        return (
                          <div
                            key={ticket.id}
                            draggable={!isMoving}
                            onDragStart={(e) => handleDragStart(e, ticket)}
                            onDragEnd={() => {
                              setDraggingTicketId(null);
                              setDragOverStatus(null);
                            }}
                            className={`group rounded-xl border border-gray-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-gray-300 hover:shadow-sm ${
                              isDragging
                                ? "opacity-50"
                                : "cursor-grab active:cursor-grabbing"
                            }`}
                          >
                            {/* Card Row 1: Status Ring + Title + Priority Icon */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-start gap-2">
                                <span className="mt-0.5 shrink-0">
                                  {renderStatusIcon(ticket.status, 14)}
                                </span>
                                <Link
                                  href={`/dashboard/tickets/${ticket.id}`}
                                  className="line-clamp-2 text-[13px] font-semibold leading-snug text-gray-900 hover:text-[#14532D]"
                                >
                                  {ticket.title}
                                </Link>
                              </div>
                              <span
                                title={`Priority: ${ticket.priority}`}
                                className="mt-0.5 shrink-0"
                              >
                                {renderPriorityIcon(ticket.priority, 13)}
                              </span>
                            </div>

                            {/* Card Row 2: 1-line Description Preview */}
                            {summary && (
                              <p className="mt-1 line-clamp-1 pl-5 text-[11.5px] text-gray-500">
                                {summary}
                              </p>
                            )}

                            {/* Card Row 3: Pastel Pills (Key, Sprint, Labels) */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-1">
                              <Link
                                href={`/dashboard/tickets/${ticket.id}`}
                                className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-gray-600 hover:text-[#14532D]"
                              >
                                {ticket.ticket_key}
                              </Link>
                              {ticket.sprint_name && (
                                <span className="rounded-md border border-emerald-200/70 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                  {ticket.sprint_name}
                                </span>
                              )}
                              {ticket.labels.slice(0, 2).map((lbl) => (
                                <span
                                  key={lbl.id}
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${getLabelPillClasses(
                                    lbl.name,
                                  )}`}
                                >
                                  {lbl.name}
                                </span>
                              ))}
                            </div>

                            {/* Card Row 4: Metadata Chips + Stacked Avatars */}
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                              <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-medium text-gray-500">
                                {ticket.due_date && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1 py-0.5 ${
                                      overdue
                                        ? "bg-red-50 font-semibold text-red-600"
                                        : "text-gray-500"
                                    }`}
                                  >
                                    <Calendar size={11} />
                                    {formatCompactDate(ticket.due_date)}
                                  </span>
                                )}

                                {commentsCount > 0 && (
                                  <span
                                    title={`${commentsCount} comments`}
                                    className="inline-flex items-center gap-0.5 text-gray-500"
                                  >
                                    <MessageSquare size={11} />
                                    {commentsCount}
                                  </span>
                                )}

                                {attachmentsCount > 0 && (
                                  <span
                                    title={`${attachmentsCount} attachments`}
                                    className="inline-flex items-center gap-0.5 text-gray-500"
                                  >
                                    <Paperclip size={11} />
                                    {attachmentsCount}
                                  </span>
                                )}

                                {githubLinkedTicketIds?.has(ticket.id) && (
                                  <Link
                                    href="/dashboard/github"
                                    title={`Linked GitHub activity for ${ticket.ticket_key}`}
                                    className="inline-flex items-center gap-0.5 text-gray-500 hover:text-[#14532D]"
                                  >
                                    <GitBranch size={11} />
                                  </Link>
                                )}

                                {ticket.estimated_effort !== null &&
                                  ticket.estimated_effort !== undefined && (
                                    <span className="text-[10px] text-gray-400">
                                      {ticket.estimated_effort}h
                                    </span>
                                  )}
                              </div>

                              <div className="flex shrink-0 items-center -space-x-1.5">
                                {isMoving && (
                                  <Loader2
                                    size={12}
                                    className="mr-1.5 animate-spin text-[#14532D]"
                                  />
                                )}
                                {ticket.tester_name && (
                                  <div
                                    title={`QA: ${ticket.tester_name}`}
                                    className={`flex h-5 w-5 items-center justify-center rounded-full border border-white text-[9px] font-bold ${getAvatarTone(
                                      ticket.tester_id,
                                    )}`}
                                  >
                                    {getInitials(ticket.tester_name)}
                                  </div>
                                )}
                                <div
                                  title={
                                    ticket.assignee_name
                                      ? `Assignee: ${ticket.assignee_name}`
                                      : "Unassigned"
                                  }
                                  className={`flex h-5 w-5 items-center justify-center rounded-full border border-white text-[9px] font-bold ${
                                    ticket.assignee_name
                                      ? getAvatarTone(ticket.assignee_id)
                                      : "border-dashed border-gray-300 bg-gray-100 text-gray-400"
                                  }`}
                                >
                                  {getInitials(ticket.assignee_name)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Column Footer: + Add task */}
                  {canCreateTicket && onCreateTicket && (
                    <div className="shrink-0 px-2 pb-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onCreateTicket(columnStatus)}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-gray-500 transition-colors hover:bg-white/90 hover:text-gray-800"
                      >
                        <Plus size={13} />
                        Add task
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
