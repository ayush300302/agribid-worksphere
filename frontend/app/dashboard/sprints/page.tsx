"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Flag,
  Loader2,
  Pencil,
  Play,
  Plus,
  Rocket,
  Trash2,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProjects } from "@/components/hooks/use-projects";
import {
  useCompleteSprint,
  useCreateSprint,
  useDeleteSprint,
  useRemoveTicketFromSprint,
  useSprints,
  useStartSprint,
  useUpdateSprint,
} from "@/components/hooks/use-sprints";
import { useTickets } from "@/components/hooks/use-tickets";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
} from "@/components/tickets/ticket-badges";
import type { Sprint, SprintStatus } from "@/lib/api/sprints";

function getSprintStatusBadge(status: SprintStatus): string {
  switch (status) {
    case "Active":
      return "border-green-200 bg-green-100 text-green-800";
    case "Completed":
      return "border-gray-200 bg-gray-100 text-gray-600";
    case "Planning":
    default:
      return "border-blue-200 bg-blue-100 text-blue-800";
  }
}

export default function SprintsPage() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" ||
    currentUser?.role === "Project Manager";

  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<SprintStatus | "">("");
  const [expandedSprintId, setExpandedSprintId] = useState<number | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);
  const [formProjectId, setFormProjectId] = useState("");
  const [formName, setFormName] = useState("");
  const [formGoal, setFormGoal] = useState("");
  const [formStartDate, setFormStartDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formError, setFormError] = useState("");

  const [completingSprint, setCompletingSprint] = useState<Sprint | null>(null);
  const [incompleteAction, setIncompleteAction] = useState<
    "move_to_backlog" | "move_to_sprint"
  >("move_to_backlog");
  const [targetSprintId, setTargetSprintId] = useState("");

  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const { data: projects = [] } = useProjects();
  const {
    data: sprints = [],
    isLoading,
    isError,
    error,
  } = useSprints({
    ...(projectFilter ? { project_id: Number(projectFilter) } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  });

  const { data: expandedTicketsData, isLoading: expandedTicketsLoading } =
    useTickets(
      { sprint_id: expandedSprintId ?? 0, page_size: 100 },
      Boolean(expandedSprintId),
    );

  const createSprint = useCreateSprint();
  const updateSprint = useUpdateSprint();
  const startSprint = useStartSprint();
  const completeSprint = useCompleteSprint();
  const removeTicketFromSprint = useRemoveTicketFromSprint();
  const deleteSprint = useDeleteSprint();

  const targetCandidateSprints = useMemo(() => {
    if (!completingSprint) return [];
    return sprints.filter(
      (s) =>
        s.project_id === completingSprint.project_id &&
        s.id !== completingSprint.id &&
        s.status !== "Completed",
    );
  }, [sprints, completingSprint]);

  function openCreateModal() {
    setEditingSprint(null);
    setFormProjectId(projectFilter || (projects[0] ? String(projects[0].id) : ""));
    setFormName("");
    setFormGoal("");
    setFormStartDate("");
    setFormEndDate("");
    setFormError("");
    setIsFormOpen(true);
  }

  function openEditModal(sprint: Sprint) {
    setEditingSprint(sprint);
    setFormProjectId(String(sprint.project_id));
    setFormName(sprint.name);
    setFormGoal(sprint.goal || "");
    setFormStartDate(sprint.start_date || "");
    setFormEndDate(sprint.end_date || "");
    setFormError("");
    setIsFormOpen(true);
  }

  async function handleSaveSprint(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    setBannerError("");
    setBannerSuccess("");

    if (!formName.trim()) {
      setFormError("Sprint name is required.");
      return;
    }
    if (formStartDate && formEndDate && formEndDate < formStartDate) {
      setFormError("End date cannot be earlier than start date.");
      return;
    }

    try {
      if (editingSprint) {
        await updateSprint.mutateAsync({
          sprintId: editingSprint.id,
          data: {
            name: formName.trim(),
            goal: formGoal.trim() || null,
            start_date: formStartDate || null,
            end_date: formEndDate || null,
          },
        });
        setBannerSuccess(`Sprint '${formName.trim()}' updated.`);
      } else {
        if (!formProjectId) {
          setFormError("Please select a project.");
          return;
        }
        await createSprint.mutateAsync({
          project_id: Number(formProjectId),
          name: formName.trim(),
          goal: formGoal.trim() || null,
          start_date: formStartDate || null,
          end_date: formEndDate || null,
        });
        setBannerSuccess(`Sprint '${formName.trim()}' created.`);
      }
      setIsFormOpen(false);
    } catch (err) {
      setFormError(extractApiErrorMessage(err, "Unable to save sprint."));
    }
  }

  async function handleStartSprint(sprint: Sprint) {
    setBannerError("");
    setBannerSuccess("");
    try {
      await startSprint.mutateAsync(sprint.id);
      setBannerSuccess(`Sprint '${sprint.name}' is now Active.`);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to start sprint."));
    }
  }

  async function handleCompleteSubmit(event: FormEvent) {
    event.preventDefault();
    if (!completingSprint) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await completeSprint.mutateAsync({
        sprintId: completingSprint.id,
        data: {
          incomplete_action: incompleteAction,
          target_sprint_id:
            incompleteAction === "move_to_sprint" && targetSprintId
              ? Number(targetSprintId)
              : null,
        },
      });
      setBannerSuccess(`Sprint '${completingSprint.name}' completed.`);
      setCompletingSprint(null);
      setTargetSprintId("");
      setIncompleteAction("move_to_backlog");
    } catch (err) {
      setBannerError(
        extractApiErrorMessage(err, "Failed to complete sprint."),
      );
    }
  }

  async function handleDeleteSprint(sprint: Sprint) {
    if (!window.confirm(`Delete Planning sprint "${sprint.name}"?`)) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await deleteSprint.mutateAsync(sprint.id);
      setBannerSuccess(`Sprint '${sprint.name}' deleted.`);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to delete sprint."));
    }
  }

  const expandedTickets = expandedTicketsData?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Sprints
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create sprints, manage active iterations, track completion progress,
            and move incomplete items on completion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/backlog"
            className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Go to Backlog
          </Link>
          {isAdminOrPM && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              <Plus size={15} />
              Create Sprint
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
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
          onChange={(e) => setStatusFilter(e.target.value as SprintStatus | "")}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#14532D]"
        >
          <option value="">All Statuses</option>
          <option value="Planning">Planning</option>
          <option value="Active">Active</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {bannerSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{bannerSuccess}</span>
          </div>
          <button type="button" onClick={() => setBannerSuccess("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <CircleAlert size={16} />
            <span>{bannerError}</span>
          </div>
          <button type="button" onClick={() => setBannerError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Sprints List */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-gray-500">
          <Loader2 size={24} className="animate-spin text-[#14532D]" />
          <span className="ml-2 text-sm">Loading sprints...</span>
        </div>
      ) : isError ? (
        <p className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-600">
          {extractApiErrorMessage(error)}
        </p>
      ) : sprints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
          <Rocket size={28} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-gray-800">
            No sprints found
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Create a sprint to plan and execute backlog items in focused cycles.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sprints.map((sprint) => {
            const isExpanded = expandedSprintId === sprint.id;
            return (
              <div
                key={sprint.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs"
              >
                <div className="p-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-green-50 px-2 py-0.5 font-mono text-xs font-bold text-[#14532D]">
                          {sprint.project_key || `P#${sprint.project_id}`}
                        </span>
                        <h2 className="text-base font-bold text-gray-900">
                          {sprint.name}
                        </h2>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSprintStatusBadge(
                            sprint.status,
                          )}`}
                        >
                          {sprint.status}
                        </span>
                      </div>

                      {sprint.goal && (
                        <p className="text-sm text-gray-600">{sprint.goal}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={13} />
                          {formatShortDate(sprint.start_date)} –{" "}
                          {formatShortDate(sprint.end_date)}
                        </span>
                        <span>
                          {sprint.completed_tickets}/{sprint.total_tickets}{" "}
                          completed ({sprint.progress_percentage.toFixed(0)}%)
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isAdminOrPM && sprint.status === "Planning" && (
                        <>
                          <button
                            type="button"
                            disabled={startSprint.isPending}
                            onClick={() => handleStartSprint(sprint)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                          >
                            <Play size={13} />
                            Start Sprint
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(sprint)}
                            className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50"
                            title="Edit sprint"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={deleteSprint.isPending}
                            onClick={() => handleDeleteSprint(sprint)}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Delete sprint"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}

                      {isAdminOrPM && sprint.status === "Active" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setCompletingSprint(sprint);
                              setIncompleteAction("move_to_backlog");
                              setTargetSprintId("");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
                          >
                            <Flag size={13} />
                            Complete Sprint
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(sprint)}
                            className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50"
                            title="Edit sprint"
                          >
                            <Pencil size={14} />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSprintId(isExpanded ? null : sprint.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        {isExpanded ? "Hide Tickets" : "View Tickets"}
                        {isExpanded ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-[#14532D] transition-all"
                      style={{
                        width: `${Math.min(100, sprint.progress_percentage)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Expanded Sprint Tickets */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/60 p-4">
                    {expandedTicketsLoading ? (
                      <div className="flex items-center gap-2 py-4 text-xs text-gray-500">
                        <Loader2
                          size={14}
                          className="animate-spin text-[#14532D]"
                        />
                        Loading sprint tickets...
                      </div>
                    ) : expandedTickets.length === 0 ? (
                      <p className="py-3 text-center text-xs text-gray-500">
                        No tickets in this sprint yet. Add tickets from the{" "}
                        <Link
                          href="/dashboard/backlog"
                          className="font-semibold text-[#14532D] hover:underline"
                        >
                          Backlog
                        </Link>
                        .
                      </p>
                    ) : (
                      <div className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
                        {expandedTickets.map((t) => (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Link
                                href={`/dashboard/tickets/${t.id}`}
                                className="font-mono font-bold text-[#14532D] hover:underline"
                              >
                                {t.ticket_key}
                              </Link>
                              <Link
                                href={`/dashboard/tickets/${t.id}`}
                                className="truncate font-medium text-gray-900 hover:text-[#14532D]"
                              >
                                {t.title}
                              </Link>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getPriorityBadgeClasses(
                                  t.priority,
                                )}`}
                              >
                                {t.priority}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClasses(
                                  t.status,
                                )}`}
                              >
                                {t.status}
                              </span>
                              {isAdminOrPM && sprint.status !== "Completed" && (
                                <button
                                  type="button"
                                  disabled={removeTicketFromSprint.isPending}
                                  onClick={() =>
                                    removeTicketFromSprint.mutate({
                                      sprintId: sprint.id,
                                      ticketId: t.id,
                                    })
                                  }
                                  className="rounded border border-gray-200 px-2 py-0.5 text-[10px] font-medium text-gray-600 hover:bg-red-50 hover:text-red-600"
                                >
                                  Move to Backlog
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Sprint Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900">
                {editingSprint ? "Edit Sprint" : "Create Sprint"}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSprint} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              {!editingSprint && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Project *
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                  >
                    <option value="">Select project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.key} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Sprint Name *
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Sprint 3 — Core Views"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Sprint Goal
                </label>
                <textarea
                  rows={2}
                  value={formGoal}
                  onChange={(e) => setFormGoal(e.target.value)}
                  placeholder="What should this sprint achieve?"
                  className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    min={new Date().toLocaleDateString("en-CA")}
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    End Date
                  </label>
                  <input
                    type="date"
                    min={formStartDate || new Date().toLocaleDateString("en-CA")}
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSprint.isPending || updateSprint.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {(createSprint.isPending || updateSprint.isPending) && (
                    <Loader2 size={13} className="animate-spin" />
                  )}
                  {editingSprint ? "Save Changes" : "Create Sprint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Sprint Modal */}
      {completingSprint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">
              Complete Sprint: {completingSprint.name}
            </h3>
            <p className="mt-1 text-xs text-gray-600">
              {completingSprint.completed_tickets} completed ·{" "}
              {completingSprint.pending_tickets} incomplete ticket(s). Choose
              what happens to incomplete work:
            </p>

            <form onSubmit={handleCompleteSubmit} className="mt-4 space-y-3">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 p-3 text-xs">
                <input
                  type="radio"
                  name="incompleteAction"
                  checked={incompleteAction === "move_to_backlog"}
                  onChange={() => setIncompleteAction("move_to_backlog")}
                  className="accent-[#14532D]"
                />
                <span className="font-medium text-gray-800">
                  Move incomplete tickets back to Backlog
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 p-3 text-xs">
                <input
                  type="radio"
                  name="incompleteAction"
                  checked={incompleteAction === "move_to_sprint"}
                  disabled={targetCandidateSprints.length === 0}
                  onChange={() => setIncompleteAction("move_to_sprint")}
                  className="accent-[#14532D]"
                />
                <span className="font-medium text-gray-800">
                  Move incomplete tickets to next Planning sprint
                </span>
              </label>

              {incompleteAction === "move_to_sprint" && (
                <select
                  value={targetSprintId}
                  onChange={(e) => setTargetSprintId(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
                  required
                >
                  <option value="">Select target sprint</option>
                  {targetCandidateSprints.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCompletingSprint(null)}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={completeSprint.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {completeSprint.isPending && (
                    <Loader2 size={13} className="animate-spin" />
                  )}
                  Complete Sprint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
