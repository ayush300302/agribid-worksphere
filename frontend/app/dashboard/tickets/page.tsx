"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Columns3,
  Eye,
  List,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Ticket as TicketIcon,
  Trash2,
  User,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useProjectMembers,
  useProjects,
} from "@/components/hooks/use-projects";
import { useTeams } from "@/components/hooks/use-teams";
import { useTicketLabels, useTickets } from "@/components/hooks/use-tickets";
import {
  useDeleteTicket,
  useRestoreTicket,
} from "@/components/hooks/use-ticket-mutations";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import { TicketFormModal } from "@/components/tickets/ticket-form-modal";
import { TicketKanbanBoard } from "@/components/tickets/ticket-kanban-board";
import type {
  SortOrder,
  Ticket,
  TicketListParams,
  TicketPriority,
  TicketSortBy,
  TicketStatus,
  TicketType,
} from "@/lib/api/tickets";

export default function TicketsPage() {
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";

  // Filters & sorting state
  const [searchQuery, setSearchQuery] = useState("");
  const [projectIdFilter, setProjectIdFilter] = useState<string>("");
  const [teamIdFilter, setTeamIdFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "">("");
  const [typeFilter, setTypeFilter] = useState<TicketType | "">("");
  const [labelFilter, setLabelFilter] = useState<string>("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("");
  const [dueFromFilter, setDueFromFilter] = useState("");
  const [dueToFilter, setDueToFilter] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [reportedByMe, setReportedByMe] = useState(false);
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [sortBy, setSortBy] = useState<TicketSortBy>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modal & feedback state
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Ticket | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const selectedProjectId = projectIdFilter ? Number(projectIdFilter) : 0;

  const { data: projects = [] } = useProjects();
  const { data: teams = [] } = useTeams();
  const { data: labels = [] } = useTicketLabels();
  const { data: projectMembers = [] } = useProjectMembers(selectedProjectId);

  const hasProjectCreatePermission = projects.some(
    (project) => project.can_create_tickets === true,
  );
  const canCreateTicket =
    isAdminOrPM ||
    ((role === "Developer" || role === "Tester") && hasProjectCreatePermission);

  const deleteTicket = useDeleteTicket();
  const restoreTicket = useRestoreTicket();

  const projectMap = useMemo(() => {
    const map = new Map<number, { key: string; name: string }>();
    projects.forEach((project) => {
      map.set(project.id, { key: project.key, name: project.name });
    });
    return map;
  }, [projects]);

  const queryParams = useMemo<TicketListParams>(() => {
    const params: TicketListParams = {
      sort_by: sortBy,
      sort_order: sortOrder,
      page,
      page_size: pageSize,
    };

    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (projectIdFilter) params.project_id = Number(projectIdFilter);
    if (teamIdFilter) params.team_id = Number(teamIdFilter);
    if (statusFilter) params.status = [statusFilter];
    if (priorityFilter) params.priority = [priorityFilter];
    if (typeFilter) params.ticket_type = [typeFilter];
    if (labelFilter) params.labels = [labelFilter];
    if (dueFromFilter) params.due_date_from = dueFromFilter;
    if (dueToFilter) params.due_date_to = dueToFilter;
    if (onlyOverdue) params.overdue = true;
    if (onlyUnassigned) params.unassigned = true;

    if (assignedToMe && currentUserId) {
      params.assignee_id = currentUserId;
    } else if (assigneeFilter && !onlyUnassigned) {
      params.assignee_id = Number(assigneeFilter);
    }

    if (reportedByMe && currentUserId) {
      params.reporter_id = currentUserId;
    }

    if (includeDeleted && isAdminOrPM) {
      params.include_deleted = true;
    }

    return params;
  }, [
    searchQuery,
    projectIdFilter,
    teamIdFilter,
    statusFilter,
    priorityFilter,
    typeFilter,
    labelFilter,
    assigneeFilter,
    dueFromFilter,
    dueToFilter,
    onlyOverdue,
    onlyUnassigned,
    assignedToMe,
    reportedByMe,
    includeDeleted,
    isAdminOrPM,
    currentUserId,
    sortBy,
    sortOrder,
    page,
  ]);

  const {
    data: ticketData,
    isLoading,
    isFetching,
    isError,
    error,
  } = useTickets(queryParams);

  const tickets = ticketData?.items ?? [];
  const totalTickets = ticketData?.total ?? 0;
  const totalPages = ticketData?.total_pages ?? 1;

  const activeFilterCount = [
    searchQuery.trim(),
    projectIdFilter,
    teamIdFilter,
    statusFilter,
    priorityFilter,
    typeFilter,
    labelFilter,
    assigneeFilter,
    dueFromFilter,
    dueToFilter,
    onlyOverdue,
    onlyUnassigned,
    assignedToMe,
    reportedByMe,
    includeDeleted,
  ].filter(Boolean).length;

  function resetAllFilters() {
    setSearchQuery("");
    setProjectIdFilter("");
    setTeamIdFilter("");
    setStatusFilter("");
    setPriorityFilter("");
    setTypeFilter("");
    setLabelFilter("");
    setAssigneeFilter("");
    setDueFromFilter("");
    setDueToFilter("");
    setOnlyOverdue(false);
    setOnlyUnassigned(false);
    setAssignedToMe(false);
    setReportedByMe(false);
    setIncludeDeleted(false);
    setPage(1);
  }

  function openCreateModal() {
    setBannerError("");
    setEditingTicket(null);
    setIsModalOpen(true);
  }

  function openEditModal(ticket: Ticket) {
    setBannerError("");
    setEditingTicket(ticket);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingTicket(null);
  }

  function canEditTicket(ticket: Ticket): boolean {
    if (ticket.is_deleted) return false;
    if (isAdminOrPM) return true;
    if (!currentUser?.id) return false;
    return (
      ticket.reporter_id === currentUser.id ||
      ticket.assignee_id === currentUser.id ||
      ticket.tester_id === currentUser.id
    );
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await deleteTicket.mutateAsync(deleteTarget.id);
      setBannerSuccess(
        `Ticket ${deleteTarget.ticket_key} archived (soft-deleted).`,
      );
      setDeleteTarget(null);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to delete ticket."));
    }
  }

  async function handleRestoreTicket(ticket: Ticket) {
    setBannerError("");
    setBannerSuccess("");
    try {
      await restoreTicket.mutateAsync(ticket.id);
      setBannerSuccess(`Ticket ${ticket.ticket_key} restored.`);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to restore ticket."));
    }
  }

  const activeMembers = useMemo(
    () => projectMembers.filter((member) => member.left_at === null),
    [projectMembers],
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Tickets
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track bugs, stories, tasks, epics, and workflow progress across your
            projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isFetching && !isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <Loader2 size={14} className="animate-spin" />
              Refreshing
            </span>
          )}

          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-[#14532D] text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <List size={14} />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "board"
                  ? "bg-[#14532D] text-white"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <Columns3 size={14} />
              Board
            </button>
          </div>

          {canCreateTicket ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534]"
            >
              <Plus size={16} />
              Create Ticket
            </button>
          ) : (
            (role === "Developer" || role === "Tester") && (
              <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                Ask your Project Manager to enable ticket creation in Project
                Members.
              </span>
            )
          )}
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerSuccess && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{bannerSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerSuccess("")}
            className="text-green-700 hover:text-green-900"
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <CircleAlert size={16} className="shrink-0" />
            <span>{bannerError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerError("")}
            className="text-red-600 hover:text-red-800"
            aria-label="Dismiss error message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {viewMode === "board" ? (
        <TicketKanbanBoard
          projectIdFilter={selectedProjectId || undefined}
          onCreateTicket={openCreateModal}
          canCreateTicket={canCreateTicket}
        />
      ) : (
        <>
          {/* Search, Filter & Sort Toolbar */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search by ticket key (e.g. AGRI-12), title, or description..."
              className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
            />
          </div>

          {/* Primary Dropdown Filters */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select
              value={projectIdFilter}
              onChange={(event) => {
                setProjectIdFilter(event.target.value);
                setAssigneeFilter("");
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="">All Projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} — {project.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as TicketStatus | "");
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="">All Statuses</option>
              {TICKET_STATUSES.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(event) => {
                setPriorityFilter(event.target.value as TicketPriority | "");
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="">All Priorities</option>
              {TICKET_PRIORITIES.map((priorityOption) => (
                <option key={priorityOption} value={priorityOption}>
                  {priorityOption}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as TicketType | "");
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="">All Types</option>
              {TICKET_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                showMoreFilters
                  ? "border-[#14532D] bg-green-50 text-[#14532D]"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <SlidersHorizontal size={15} />
              More Filters
            </button>
          </div>
        </div>

        {/* Quick Toggle Chips + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAssignedToMe((prev) => !prev);
                setOnlyUnassigned(false);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                assignedToMe
                  ? "border-[#14532D] bg-[#14532D] text-white"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Assigned to Me
            </button>

            <button
              type="button"
              onClick={() => {
                setReportedByMe((prev) => !prev);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                reportedByMe
                  ? "border-[#14532D] bg-[#14532D] text-white"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Reported by Me
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyUnassigned((prev) => !prev);
                setAssignedToMe(false);
                setAssigneeFilter("");
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                onlyUnassigned
                  ? "border-[#14532D] bg-[#14532D] text-white"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Unassigned
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyOverdue((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                onlyOverdue
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              <AlertTriangle size={12} />
              Overdue
            </button>

            {isAdminOrPM && (
              <button
                type="button"
                onClick={() => {
                  setIncludeDeleted((prev) => !prev);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  includeDeleted
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Archive size={12} />
                Include Deleted
              </button>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                <X size={12} />
                Clear Filters ({activeFilterCount})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500">Sort by</span>
            <select
              value={sortBy}
              onChange={(event) => {
                setSortBy(event.target.value as TicketSortBy);
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="created_at">Created Date</option>
              <option value="updated_at">Updated Date</option>
              <option value="due_date">Due Date</option>
              <option value="priority">Priority</option>
            </select>
            <select
              value={sortOrder}
              onChange={(event) => {
                setSortOrder(event.target.value as SortOrder);
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="desc">Newest / Highest</option>
              <option value="asc">Oldest / Lowest</option>
            </select>
          </div>
        </div>

        {/* Expanded More Filters Drawer */}
        {showMoreFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Team
              </label>
              <select
                value={teamIdFilter}
                onChange={(event) => {
                  setTeamIdFilter(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
              >
                <option value="">All Teams</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Label
              </label>
              <select
                value={labelFilter}
                onChange={(event) => {
                  setLabelFilter(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
              >
                <option value="">All Labels</option>
                {labels.map((label) => (
                  <option key={label.id} value={label.name}>
                    {label.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Assignee (select project first)
              </label>
              <select
                disabled={!selectedProjectId || onlyUnassigned || assignedToMe}
                value={assigneeFilter}
                onChange={(event) => {
                  setAssigneeFilter(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D] disabled:bg-gray-50"
              >
                <option value="">
                  {!selectedProjectId
                    ? "Choose a project first"
                    : "Any Assignee"}
                </option>
                {activeMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.user_name || `User #${member.user_id}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Due Date From
              </label>
              <input
                type="date"
                value={dueFromFilter}
                onChange={(event) => {
                  setDueFromFilter(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Due Date To
              </label>
              <input
                type="date"
                value={dueToFilter}
                onChange={(event) => {
                  setDueToFilter(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Ticket List Card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500">
            <Loader2 size={28} className="animate-spin text-[#14532D]" />
            <p className="mt-3 text-sm font-medium">Loading tickets...</p>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <CircleAlert size={32} className="text-red-500" />
            <p className="mt-3 text-sm font-semibold text-gray-900">
              Unable to load tickets
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {extractApiErrorMessage(error)}
            </p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-[#14532D]">
              <TicketIcon size={24} />
            </div>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
              No tickets found
            </h3>
            <p className="mt-1 max-w-md text-sm text-gray-500">
              {activeFilterCount > 0
                ? "No tickets match the selected filters. Try adjusting or clearing your filters."
                : "Get started by creating the first ticket for your project."}
            </p>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Clear All Filters
              </button>
            ) : (
              canCreateTicket && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
                >
                  <Plus size={16} />
                  Create Ticket
                </button>
              )
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left">
                <thead className="bg-gray-50/80 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3.5">Ticket</th>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">People</th>
                    <th className="px-4 py-3.5">Timeline</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white text-sm">
                  {tickets.map((ticket) => {
                    const projectInfo = projectMap.get(ticket.project_id);
                    const overdue = isTicketOverdue(ticket);
                    const visibleLabels = ticket.labels.slice(0, 3);
                    const extraLabels =
                      ticket.labels.length - visibleLabels.length;

                    return (
                      <tr
                        key={ticket.id}
                        className={`transition-colors hover:bg-gray-50/70 ${
                          ticket.is_deleted ? "bg-red-50/30 opacity-75" : ""
                        }`}
                      >
                        {/* Ticket Key + Title + Type + Labels */}
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="font-mono text-xs font-semibold text-[#14532D] hover:underline"
                            >
                              {ticket.ticket_key}
                            </Link>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${getTypeBadgeClasses(
                                ticket.ticket_type,
                              )}`}
                            >
                              {ticket.ticket_type}
                            </span>
                            {ticket.is_deleted && (
                              <span className="inline-flex items-center rounded-md border border-red-200 bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                Deleted
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/dashboard/tickets/${ticket.id}`}
                            className="mt-1 block font-medium text-gray-900 hover:text-[#14532D]"
                          >
                            {ticket.title}
                          </Link>

                          {ticket.labels.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {visibleLabels.map((label) => (
                                <span
                                  key={label.id}
                                  className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700"
                                >
                                  <Tag size={10} className="text-gray-400" />
                                  {label.name}
                                </span>
                              ))}
                              {extraLabels > 0 && (
                                <span className="text-[11px] font-medium text-gray-500">
                                  +{extraLabels} more
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Project */}
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          {projectInfo ? (
                            <div>
                              <span className="font-mono text-xs font-semibold text-gray-700">
                                {projectInfo.key}
                              </span>
                              <p className="text-xs text-gray-500">
                                {projectInfo.name}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-500">
                              Project #{ticket.project_id}
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                              ticket.status,
                            )}`}
                          >
                            {ticket.status}
                          </span>
                        </td>

                        {/* Priority */}
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getPriorityBadgeClasses(
                              ticket.priority,
                            )}`}
                          >
                            {ticket.priority}
                          </span>
                        </td>

                        {/* People */}
                        <td className="px-4 py-3.5 align-top text-xs text-gray-600">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <User size={12} className="text-gray-400" />
                              <span className="font-medium text-gray-800">
                                {ticket.assignee_name || "Unassigned"}
                              </span>
                            </div>
                            {ticket.tester_name && (
                              <p className="text-[11px] text-gray-500">
                                QA: {ticket.tester_name}
                              </p>
                            )}
                            <p className="text-[11px] text-gray-400">
                              By:{" "}
                              {ticket.reporter_name ||
                                `User #${ticket.reporter_id}`}
                            </p>
                          </div>
                        </td>

                        {/* Due Date & Effort */}
                        <td className="px-4 py-3.5 align-top whitespace-nowrap text-xs">
                          <div
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              overdue ? "text-red-600" : "text-gray-700"
                            }`}
                          >
                            {overdue ? (
                              <AlertTriangle size={13} />
                            ) : (
                              <Clock size={13} className="text-gray-400" />
                            )}
                            <span>{formatShortDate(ticket.due_date)}</span>
                          </div>
                          {overdue && (
                            <p className="mt-0.5 text-[11px] font-semibold text-red-600">
                              Overdue
                            </p>
                          )}
                          {ticket.estimated_effort !== null && (
                            <p className="mt-0.5 text-[11px] text-gray-500">
                              Est: {ticket.estimated_effort}h
                            </p>
                          )}
                        </td>

                        {/* Row Actions */}
                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              title="View ticket details"
                              className="rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                            >
                              <Eye size={15} />
                            </Link>

                            {canEditTicket(ticket) && (
                              <button
                                type="button"
                                onClick={() => openEditModal(ticket)}
                                title="Edit ticket"
                                className="rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                              >
                                <Pencil size={15} />
                              </button>
                            )}

                            {isAdminOrPM && !ticket.is_deleted && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(ticket)}
                                title="Archive (soft delete) ticket"
                                className="rounded-lg border border-red-200 p-1.5 text-red-600 transition-colors hover:bg-red-50"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}

                            {isAdminOrPM && ticket.is_deleted && (
                              <button
                                type="button"
                                disabled={restoreTicket.isPending}
                                onClick={() => handleRestoreTicket(ticket)}
                                title="Restore ticket"
                                className="rounded-lg border border-green-200 p-1.5 text-green-700 transition-colors hover:bg-green-50 disabled:opacity-50"
                              >
                                <RotateCcw size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200 bg-gray-50/50 px-4 py-3 text-sm sm:flex-row">
              <p className="text-xs text-gray-600">
                Showing page <span className="font-semibold">{page}</span> of{" "}
                <span className="font-semibold">{totalPages}</span> (
                <span className="font-semibold">{totalTickets}</span> total{" "}
                {totalTickets === 1 ? "ticket" : "tickets"})
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
        </>
      )}

      {/* Create / Edit Ticket Modal */}
      {isModalOpen && (
        <TicketFormModal
          key={
            editingTicket
              ? `edit-${editingTicket.id}`
              : `create-${projectIdFilter || "all"}`
          }
          isOpen={isModalOpen}
          onClose={closeModal}
          editingTicket={editingTicket}
          defaultProjectId={selectedProjectId || undefined}
          onSuccessMessage={(message) => setBannerSuccess(message)}
        />
      )}

      {/* Soft Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Archive Ticket {deleteTarget.ticket_key}?
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Are you sure you want to soft-delete{" "}
                  <span className="font-medium text-gray-900">
                    {deleteTarget.title}
                  </span>
                  ? Admins and Project Managers can restore it later using the
                  Include Deleted filter.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleteTicket.isPending}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteTicket.isPending}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteTicket.isPending && (
                  <Loader2 size={15} className="animate-spin" />
                )}
                Archive Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
