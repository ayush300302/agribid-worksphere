"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  Check,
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

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useProjectMembers,
  useProjects,
} from "@/components/hooks/use-projects";
import { useTeams } from "@/components/hooks/use-teams";
import { useGitHubActivity } from "@/components/hooks/use-github";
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

  const [sortBy, setSortBy] = useState<TicketSortBy>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Modal & feedback state
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [createDefaultStatus, setCreateDefaultStatus] =
    useState<TicketStatus>("Backlog");
  const [deleteTarget, setDeleteTarget] = useState<Ticket | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const selectedProjectId = projectIdFilter ? Number(projectIdFilter) : 0;

  const { data: projects = [] } = useProjects();
  const { data: teams = [] } = useTeams();
  const { data: labels = [] } = useTicketLabels();
  const { data: projectMembers = [] } = useProjectMembers(selectedProjectId);
  const { data: githubData } = useGitHubActivity(
    selectedProjectId ? { project_id: selectedProjectId } : {},
  );
  const githubEventCount = githubData?.summary?.total_events ?? 0;
  const githubLinkedTicketIds = useMemo(() => {
    const ids = new Set<number>();
    (githubData?.items ?? []).forEach((item) => {
      if (item.ticket_id) ids.add(item.ticket_id);
    });
    return ids;
  }, [githubData?.items]);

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

  function openCreateModal(initialStatus: TicketStatus = "Backlog") {
    setBannerError("");
    setEditingTicket(null);
    setCreateDefaultStatus(initialStatus);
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
    <div className="space-y-3">
      {/* Compact Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-bold tracking-tight text-gray-900">
            Tickets
          </h1>
          <span className="rounded-md border border-gray-200 bg-white px-2 py-0.5 text-xs font-semibold text-gray-600">
            {totalTickets}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFetching && !isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <Loader2 size={14} className="animate-spin" />
              Refreshing
            </span>
          )}

          <Link
            href="/dashboard/github"
            title="View GitHub commits & PR activity"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-2xs transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="h-3.5 w-3.5"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
            GitHub
            {githubEventCount > 0 && (
              <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                {githubEventCount}
              </span>
            )}
          </Link>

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
              onClick={() => openCreateModal()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#166534]"
            >
              <Plus size={14} />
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
          githubLinkedTicketIds={githubLinkedTicketIds}
        />
      ) : (
        <>
          {/* Compact Single-Row Filter, Search & Sort Toolbar */}
          <div className="space-y-2 rounded-xl border border-gray-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Popover */}
              <Popover>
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
                  className="w-80 border border-gray-200 bg-white p-3 shadow-lg"
                >
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Status
                        </label>
                        <select
                          value={statusFilter}
                          onChange={(event) => {
                            setStatusFilter(
                              event.target.value as TicketStatus | "",
                            );
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                        >
                          <option value="">All Statuses</option>
                          {TICKET_STATUSES.map((statusOption) => (
                            <option key={statusOption} value={statusOption}>
                              {statusOption}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Priority
                        </label>
                        <select
                          value={priorityFilter}
                          onChange={(event) => {
                            setPriorityFilter(
                              event.target.value as TicketPriority | "",
                            );
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                        >
                          <option value="">All Priorities</option>
                          {TICKET_PRIORITIES.map((priorityOption) => (
                            <option key={priorityOption} value={priorityOption}>
                              {priorityOption}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Type
                        </label>
                        <select
                          value={typeFilter}
                          onChange={(event) => {
                            setTypeFilter(
                              event.target.value as TicketType | "",
                            );
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                        >
                          <option value="">All Types</option>
                          {TICKET_TYPES.map((typeOption) => (
                            <option key={typeOption} value={typeOption}>
                              {typeOption}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Team
                        </label>
                        <select
                          value={teamIdFilter}
                          onChange={(event) => {
                            setTeamIdFilter(event.target.value);
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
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
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Label
                        </label>
                        <select
                          value={labelFilter}
                          onChange={(event) => {
                            setLabelFilter(event.target.value);
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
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
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Assignee
                        </label>
                        <select
                          disabled={
                            !selectedProjectId || onlyUnassigned || assignedToMe
                          }
                          value={assigneeFilter}
                          onChange={(event) => {
                            setAssigneeFilter(event.target.value);
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D] disabled:bg-gray-50"
                        >
                          <option value="">
                            {!selectedProjectId
                              ? "Pick project first"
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
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Due From
                        </label>
                        <input
                          type="date"
                          value={dueFromFilter}
                          onChange={(event) => {
                            setDueFromFilter(event.target.value);
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-gray-500">
                          Due To
                        </label>
                        <input
                          type="date"
                          value={dueToFilter}
                          onChange={(event) => {
                            setDueToFilter(event.target.value);
                            setPage(1);
                          }}
                          className="w-full rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                        />
                      </div>
                    </div>

                    <div className="h-px bg-gray-100" />

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAssignedToMe((prev) => !prev);
                          setOnlyUnassigned(false);
                          setPage(1);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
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
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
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
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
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
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          onlyOverdue
                            ? "border-red-600 bg-red-600 text-white"
                            : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        <AlertTriangle size={11} />
                        Overdue
                      </button>

                      {isAdminOrPM && (
                        <button
                          type="button"
                          onClick={() => {
                            setIncludeDeleted((prev) => !prev);
                            setPage(1);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            includeDeleted
                              ? "border-amber-600 bg-amber-600 text-white"
                              : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          <Archive size={11} />
                          Include Deleted
                        </button>
                      )}
                    </div>

                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="w-full rounded-lg border border-gray-200 py-1.5 text-center text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Clear all filters ({activeFilterCount})
                      </button>
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Sort Popover */}
              <Popover>
                <PopoverTrigger
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <ArrowUpDown size={13} />
                  Sort
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-56 border border-gray-200 bg-white p-2 shadow-lg"
                >
                  <div className="space-y-1 text-xs">
                    {[
                      { label: "Created Date", key: "created_at" as const },
                      { label: "Updated Date", key: "updated_at" as const },
                      { label: "Due Date", key: "due_date" as const },
                      { label: "Priority", key: "priority" as const },
                    ].map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setSortBy(item.key);
                          setPage(1);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-gray-700 hover:bg-gray-100"
                      >
                        <span>{item.label}</span>
                        {sortBy === item.key && (
                          <Check size={13} className="text-[#14532D]" />
                        )}
                      </button>
                    ))}
                    <div className="my-1 h-px bg-gray-100" />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSortOrder("desc");
                          setPage(1);
                        }}
                        className={`rounded-md py-1 text-center text-[11px] font-medium ${
                          sortOrder === "desc"
                            ? "bg-[#14532D] text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        Newest / High
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSortOrder("asc");
                          setPage(1);
                        }}
                        className={`rounded-md py-1 text-center text-[11px] font-medium ${
                          sortOrder === "asc"
                            ? "bg-[#14532D] text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        Oldest / Low
                      </button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Generous Search Input */}
              <div className="relative min-w-[220px] flex-1">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by key (e.g. E2E-12), title, or description..."
                  className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs text-gray-800 outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                />
              </div>

              {/* Project quick select */}
              <select
                value={projectIdFilter}
                onChange={(event) => {
                  setProjectIdFilter(event.target.value);
                  setAssigneeFilter("");
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-[#14532D]"
              >
                <option value="">All Projects</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.key} — {project.name}
                  </option>
                ))}
              </select>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <X size={12} />
                  Clear ({activeFilterCount})
                </button>
              )}
            </div>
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
                  onClick={() => openCreateModal()}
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
                <thead className="bg-gray-50/80 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-3 py-2">Ticket</th>
                    <th className="px-3 py-2">Project</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Assignee</th>
                    <th className="px-3 py-2">Due</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white text-xs">
                  {tickets.map((ticket) => {
                    const projectInfo = projectMap.get(ticket.project_id);
                    const overdue = isTicketOverdue(ticket);

                    return (
                      <tr
                        key={ticket.id}
                        className={`group transition-colors hover:bg-gray-50/80 ${
                          ticket.is_deleted ? "bg-red-50/30 opacity-75" : ""
                        }`}
                      >
                        {/* Ticket Key + Type + Title (single-line Linear style) */}
                        <td className="max-w-[380px] px-3 py-1.5 align-middle">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="shrink-0 font-mono text-[11px] font-semibold text-[#14532D] hover:underline"
                            >
                              {ticket.ticket_key}
                            </Link>
                            <span
                              className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${getTypeBadgeClasses(
                                ticket.ticket_type,
                              )}`}
                            >
                              {ticket.ticket_type}
                            </span>
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              title={ticket.title}
                              className="truncate font-medium text-gray-900 hover:text-[#14532D]"
                            >
                              {ticket.title}
                            </Link>
                            {ticket.labels.length > 0 && (
                              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 xl:inline-flex">
                                <Tag size={9} className="text-gray-400" />
                                {ticket.labels[0].name}
                              </span>
                            )}
                            {ticket.is_deleted && (
                              <span className="inline-flex shrink-0 items-center rounded border border-red-200 bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                                Deleted
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Project */}
                        <td className="px-3 py-1.5 align-middle whitespace-nowrap">
                          <span className="font-mono text-[11px] font-semibold text-gray-700">
                            {projectInfo ? projectInfo.key : `#${ticket.project_id}`}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="px-3 py-1.5 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${getStatusBadgeClasses(
                              ticket.status,
                            )}`}
                          >
                            {ticket.status}
                          </span>
                        </td>

                        {/* Priority */}
                        <td className="px-3 py-1.5 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${getPriorityBadgeClasses(
                              ticket.priority,
                            )}`}
                          >
                            {ticket.priority}
                          </span>
                        </td>

                        {/* Assignee */}
                        <td className="px-3 py-1.5 align-middle whitespace-nowrap text-xs text-gray-700">
                          <div className="inline-flex items-center gap-1.5">
                            <User size={12} className="text-gray-400" />
                            <span className="max-w-[130px] truncate font-medium text-gray-800">
                              {ticket.assignee_name || "Unassigned"}
                            </span>
                          </div>
                        </td>

                        {/* Due Date */}
                        <td className="px-3 py-1.5 align-middle whitespace-nowrap text-xs">
                          <div
                            className={`inline-flex items-center gap-1 font-medium ${
                              overdue ? "text-red-600" : "text-gray-600"
                            }`}
                          >
                            {overdue ? (
                              <AlertTriangle size={12} />
                            ) : (
                              <Clock size={12} className="text-gray-400" />
                            )}
                            <span>{formatShortDate(ticket.due_date)}</span>
                          </div>
                        </td>

                        {/* Row Actions */}
                        <td className="px-3 py-1.5 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              title="View ticket details"
                              className="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                            >
                              <Eye size={14} />
                            </Link>

                            {canEditTicket(ticket) && (
                              <button
                                type="button"
                                onClick={() => openEditModal(ticket)}
                                title="Edit ticket"
                                className="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                              >
                                <Pencil size={14} />
                              </button>
                            )}

                            {isAdminOrPM && !ticket.is_deleted && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(ticket)}
                                title="Archive (soft delete) ticket"
                                className="rounded-md p-1 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}

                            {isAdminOrPM && ticket.is_deleted && (
                              <button
                                type="button"
                                disabled={restoreTicket.isPending}
                                onClick={() => handleRestoreTicket(ticket)}
                                title="Restore ticket"
                                className="rounded-md p-1 text-green-700 transition-colors hover:bg-green-50 disabled:opacity-50"
                              >
                                <RotateCcw size={14} />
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
              : `create-${projectIdFilter || "all"}-${createDefaultStatus}`
          }
          isOpen={isModalOpen}
          onClose={closeModal}
          editingTicket={editingTicket}
          defaultProjectId={selectedProjectId || undefined}
          defaultStatus={createDefaultStatus}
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
