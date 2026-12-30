"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { useForm, useWatch } from "react-hook-form";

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
import { CompleteSprintModal } from "@/components/sprints/complete-sprint-modal";
import { SprintFormModal } from "@/components/sprints/sprint-form-modal";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
} from "@/components/tickets/ticket-badges";
import {
  sprintFormSchema,
  type SprintFormValues,
} from "@/schemas/sprints.schema";
import type { Sprint, SprintStatus } from "@/types/sprints.types";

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

export function SprintsContainer() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" || currentUser?.role === "Project Manager";

  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<SprintStatus | "">("");
  const [expandedSprintId, setExpandedSprintId] = useState<number | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);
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

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isValid },
  } = useForm<SprintFormValues>({
    resolver: zodResolver(sprintFormSchema),
    mode: "onChange",
    defaultValues: {
      project_id: "",
      name: "",
      goal: "",
      start_date: "",
      end_date: "",
    },
  });

  const startDateValue = useWatch({ control, name: "start_date" }) ?? "";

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
    reset({
      project_id: projectFilter || (projects[0] ? String(projects[0].id) : ""),
      name: "",
      goal: "",
      start_date: "",
      end_date: "",
    });
    setFormError("");
    setIsFormOpen(true);
  }

  function openEditModal(sprint: Sprint) {
    setEditingSprint(sprint);
    reset({
      project_id: String(sprint.project_id),
      name: sprint.name,
      goal: sprint.goal || "",
      start_date: sprint.start_date || "",
      end_date: sprint.end_date || "",
    });
    setFormError("");
    setIsFormOpen(true);
  }

  const onSaveSprint = handleSubmit(async (values) => {
    setFormError("");
    setBannerError("");
    setBannerSuccess("");

    try {
      if (editingSprint) {
        await updateSprint.mutateAsync({
          sprintId: editingSprint.id,
          data: {
            name: values.name.trim(),
            goal: values.goal.trim() || null,
            start_date: values.start_date || null,
            end_date: values.end_date || null,
          },
        });
        setBannerSuccess(`Sprint '${values.name.trim()}' updated.`);
      } else {
        if (!values.project_id) {
          setFormError("Please select a project.");
          return;
        }
        await createSprint.mutateAsync({
          project_id: Number(values.project_id),
          name: values.name.trim(),
          goal: values.goal.trim() || null,
          start_date: values.start_date || null,
          end_date: values.end_date || null,
        });
        setBannerSuccess(`Sprint '${values.name.trim()}' created.`);
      }
      setIsFormOpen(false);
    } catch (err) {
      setFormError(extractApiErrorMessage(err, "Unable to save sprint."));
    }
  });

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

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-[#14532D] transition-all"
                      style={{
                        width: `${Math.min(100, sprint.progress_percentage)}%`,
                      }}
                    />
                  </div>
                </div>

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

      {isFormOpen && (
        <SprintFormModal
          editingSprint={editingSprint}
          projects={projects}
          register={register}
          errors={errors}
          startDateValue={startDateValue}
          formError={formError}
          isPending={createSprint.isPending || updateSprint.isPending}
          isValid={isValid}
          onClose={() => setIsFormOpen(false)}
          onSubmit={onSaveSprint}
        />
      )}

      {completingSprint && (
        <CompleteSprintModal
          sprint={completingSprint}
          candidateSprints={targetCandidateSprints}
          incompleteAction={incompleteAction}
          targetSprintId={targetSprintId}
          isPending={completeSprint.isPending}
          onActionChange={setIncompleteAction}
          onTargetSprintChange={setTargetSprintId}
          onClose={() => setCompletingSprint(null)}
          onSubmit={handleCompleteSubmit}
        />
      )}
    </div>
  );
}
