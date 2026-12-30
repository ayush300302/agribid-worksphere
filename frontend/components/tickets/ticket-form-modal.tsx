"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, CircleAlert, Loader2, Plus, Tag, X } from "lucide-react";

import { RichTextEditor } from "@/components/ui/rich-text-editor";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useProjectMembers,
  useProjects,
} from "@/components/hooks/use-projects";
import { useTicketLabels, useTickets } from "@/components/hooks/use-tickets";
import {
  useCreateTicket,
  useUpdateTicket,
} from "@/components/hooks/use-ticket-mutations";
import {
  TICKET_PRIORITIES,
  TICKET_TYPES,
  extractApiErrorMessage,
} from "@/components/tickets/ticket-badges";
import type {
  Ticket,
  TicketCreate,
  TicketPriority,
  TicketStatus,
  TicketType,
  TicketUpdate,
} from "@/lib/api/tickets";

const ticketFormSchema = z
  .object({
    project_id: z.string().min(1, "Project is required"),
    title: z
      .string()
      .trim()
      .min(1, "Ticket title is required")
      .max(200, "Title cannot exceed 200 characters"),
    description: z.string().max(50000).optional(),
    ticket_type: z.enum([
      "Epic",
      "Story",
      "Task",
      "Subtask",
      "Bug",
      "Improvement",
      "Technical Debt",
    ]),
    status: z.enum([
      "Backlog",
      "To Do",
      "In Progress",
      "In Review",
      "Testing",
      "Done",
      "Blocked",
      "Reopened",
      "Cancelled",
    ]),
    priority: z.enum(["Low", "Medium", "High", "Critical"]),
    assignee_id: z.string().optional(),
    tester_id: z.string().optional(),
    parent_ticket_id: z.string().optional(),
    start_date: z.string().optional(),
    due_date: z.string().optional(),
    estimated_effort: z.string().optional(),
  })
  .refine(
    (values) => {
      if (values.start_date && values.due_date) {
        return values.due_date >= values.start_date;
      }
      return true;
    },
    {
      message: "Due date cannot be earlier than start date",
      path: ["due_date"],
    },
  )
  .refine(
    (values) => {
      if (!values.estimated_effort || !values.estimated_effort.trim()) {
        return true;
      }
      const parsed = Number(values.estimated_effort);
      return !Number.isNaN(parsed) && parsed >= 0;
    },
    {
      message: "Estimated effort must be 0 or greater",
      path: ["estimated_effort"],
    },
  )
  .refine(
    (values) => {
      if (values.ticket_type === "Subtask") {
        return Boolean(values.parent_ticket_id?.trim());
      }
      return true;
    },
    {
      message: "A Subtask must have a parent ticket",
      path: ["parent_ticket_id"],
    },
  );

type TicketFormValues = z.infer<typeof ticketFormSchema>;

interface TicketFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTicket?: Ticket | null;
  defaultProjectId?: number;
  defaultStatus?: TicketStatus;
  onSuccessMessage?: (message: string) => void;
}

export function TicketFormModal({
  isOpen,
  onClose,
  editingTicket = null,
  defaultProjectId,
  defaultStatus = "Backlog",
  onSuccessMessage,
}: TicketFormModalProps) {
  const isEditing = Boolean(editingTicket);

  const { data: currentUser } = useCurrentUser();
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";
  const isTester = role === "Tester";

  const { data: projects = [], isLoading: projectsLoading } = useProjects();
  const { data: existingLabels = [] } = useTicketLabels(isOpen);

  const createTicket = useCreateTicket();
  const updateTicket = useUpdateTicket();

  const [labels, setLabels] = useState<string[]>(() =>
    editingTicket ? editingTicket.labels.map((item) => item.name) : [],
  );
  const [labelInput, setLabelInput] = useState("");
  const [createMore, setCreateMore] = useState(false);
  const [serverError, setServerError] = useState("");
  const [batchSuccess, setBatchSuccess] = useState("");

  const allowedCreateTypes = useMemo<TicketType[]>(() => {
    if (isAdminOrPM) return TICKET_TYPES;
    if (isTester) return ["Bug"];
    return TICKET_TYPES.filter((type) => type !== "Epic");
  }, [isAdminOrPM, isTester]);

  const creatableProjects = useMemo(() => {
    if (isEditing || isAdminOrPM) return projects;
    return projects.filter((project) => project.can_create_tickets === true);
  }, [projects, isEditing, isAdminOrPM]);

  const initialProjectId = editingTicket
    ? String(editingTicket.project_id)
    : defaultProjectId
      ? String(defaultProjectId)
      : "";

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    mode: "onChange",
    defaultValues: {
      project_id: initialProjectId,
      title: editingTicket?.title ?? "",
      description: editingTicket?.description ?? "",
      ticket_type: editingTicket?.ticket_type ?? (isTester ? "Bug" : "Task"),
      status: editingTicket?.status ?? defaultStatus,
      priority: editingTicket?.priority ?? "Medium",
      assignee_id: editingTicket?.assignee_id
        ? String(editingTicket.assignee_id)
        : "",
      tester_id: editingTicket?.tester_id
        ? String(editingTicket.tester_id)
        : "",
      parent_ticket_id: editingTicket?.parent_ticket_id
        ? String(editingTicket.parent_ticket_id)
        : "",
      start_date: editingTicket?.start_date ?? "",
      due_date: editingTicket?.due_date ?? "",
      estimated_effort:
        editingTicket?.estimated_effort !== null &&
        editingTicket?.estimated_effort !== undefined
          ? String(editingTicket.estimated_effort)
          : "",
    },
  });

  const selectedProjectId = Number(
    useWatch({ control, name: "project_id" }) || 0,
  );
  const selectedType = useWatch({ control, name: "ticket_type" });
  const selectedStartDate = useWatch({ control, name: "start_date" });
  const todayIso = new Date().toLocaleDateString("en-CA");

  const { data: projectMembers = [], isLoading: membersLoading } =
    useProjectMembers(selectedProjectId);

  const { data: projectTicketsData } = useTickets(
    { project_id: selectedProjectId, page_size: 100 },
    isOpen && selectedProjectId > 0,
  );

  const developers = useMemo(
    () =>
      projectMembers.filter(
        (member) => !member.left_at && member.role === "Developer",
      ),
    [projectMembers],
  );

  const testers = useMemo(
    () =>
      projectMembers.filter(
        (member) => !member.left_at && member.role === "Tester",
      ),
    [projectMembers],
  );

  const parentCandidates = useMemo(() => {
    const items = projectTicketsData?.items ?? [];
    return items.filter((item) => {
      if (editingTicket && item.id === editingTicket.id) return false;
      if (selectedType === "Epic") return false;
      if (selectedType === "Subtask") return item.ticket_type !== "Subtask";
      return item.ticket_type === "Epic";
    });
  }, [projectTicketsData?.items, editingTicket, selectedType]);

  if (!isOpen) return null;

  const isSubmitting = createTicket.isPending || updateTicket.isPending;

  function addLabel(rawValue: string) {
    const cleaned = rawValue.trim();
    if (!cleaned || cleaned.length > 50) return;

    const alreadyExists = labels.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase(),
    );
    if (!alreadyExists) {
      setLabels((prev) => [...prev, cleaned]);
    }
    setLabelInput("");
  }

  function removeLabel(labelToRemove: string) {
    setLabels((prev) => prev.filter((item) => item !== labelToRemove));
  }

  async function onSubmit(values: TicketFormValues) {
    setServerError("");
    setBatchSuccess("");

    const parsedEffort =
      values.estimated_effort && values.estimated_effort.trim()
        ? Number(values.estimated_effort)
        : null;

    const parsedParentId =
      values.ticket_type !== "Epic" && values.parent_ticket_id?.trim()
        ? Number(values.parent_ticket_id)
        : null;

    try {
      if (editingTicket) {
        const updatePayload: TicketUpdate = {
          title: values.title.trim(),
          description: values.description?.trim() || null,
          ticket_type: values.ticket_type as TicketType,
          priority: values.priority as TicketPriority,
          parent_ticket_id: parsedParentId,
          start_date: values.start_date || null,
          due_date: values.due_date || null,
          estimated_effort: parsedEffort,
          labels,
          ...(isAdminOrPM && {
            assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
            tester_id: values.tester_id ? Number(values.tester_id) : null,
          }),
        };

        const updated = await updateTicket.mutateAsync({
          ticketId: editingTicket.id,
          data: updatePayload,
        });

        onSuccessMessage?.(
          `Ticket ${updated.ticket_key} updated successfully.`,
        );
        onClose();
        return;
      }

      const createPayload: TicketCreate = {
        project_id: Number(values.project_id),
        title: values.title.trim(),
        description: values.description?.trim() || null,
        ticket_type: values.ticket_type as TicketType,
        status: values.status as TicketStatus,
        priority: values.priority as TicketPriority,
        parent_ticket_id: parsedParentId,
        start_date: values.start_date || null,
        due_date: values.due_date || null,
        estimated_effort: parsedEffort,
        labels,
        ...(isAdminOrPM && {
          assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
          tester_id: values.tester_id ? Number(values.tester_id) : null,
        }),
      };

      const created = await createTicket.mutateAsync(createPayload);

      if (createMore) {
        setBatchSuccess(`Created ${created.ticket_key}: ${created.title}`);
        reset({
          project_id: values.project_id,
          title: "",
          description: "",
          ticket_type: isTester ? "Bug" : values.ticket_type,
          status: defaultStatus,
          priority: "Medium",
          assignee_id: "",
          tester_id: "",
          parent_ticket_id: "",
          start_date: "",
          due_date: "",
          estimated_effort: "",
        });
        setLabels([]);
        setLabelInput("");
      } else {
        onSuccessMessage?.(
          `Ticket ${created.ticket_key} created successfully.`,
        );
        onClose();
      }
    } catch (error) {
      setServerError(extractApiErrorMessage(error));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-modal-title"
        className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5">
          <div>
            <h2
              id="ticket-modal-title"
              className="text-lg font-bold text-gray-900"
            >
              {isEditing
                ? `Edit Ticket (${editingTicket?.ticket_key})`
                : "Create Ticket"}
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {isEditing
                ? "Update ticket details, assignments, schedule, or labels."
                : "Create a new work item in an active project."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close ticket modal"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 p-6">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <CircleAlert size={17} className="mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {batchSuccess && (
            <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
              <span>{batchSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Project */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Project *
              </label>
              <select
                disabled={isEditing || projectsLoading || isSubmitting}
                {...register("project_id", {
                  onChange: () => {
                    setValue("assignee_id", "");
                    setValue("tester_id", "");
                    setValue("parent_ticket_id", "");
                  },
                })}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
              >
                <option value="">
                  {projectsLoading
                    ? "Loading projects..."
                    : creatableProjects.length === 0
                      ? "No permitted projects available"
                      : "Select project"}
                </option>
                {creatableProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.key} — {project.name}
                  </option>
                ))}
              </select>
              {errors.project_id && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.project_id.message}
                </p>
              )}
            </div>

            {/* Ticket Type */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Type *
              </label>
              <select
                disabled={isSubmitting || (isTester && !isEditing)}
                {...register("ticket_type", {
                  onChange: () => {
                    setValue("parent_ticket_id", "");
                  },
                })}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
              >
                {(isEditing ? TICKET_TYPES : allowedCreateTypes).map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Title */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Title *
              </label>
              <input
                type="text"
                maxLength={200}
                disabled={isSubmitting}
                placeholder="Summarize the task, story, or bug..."
                {...register("title")}
                className={`w-full rounded-lg border px-3 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 ${
                  errors.title
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-gray-200 focus:border-[#14532D] focus:ring-green-100"
                }`}
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.title.message}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Description
              </label>
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <RichTextEditor
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                    placeholder="Add acceptance criteria, reproduction steps, or context..."
                    minHeightClass="min-h-[140px]"
                  />
                )}
              />
            </div>

            {/* Priority */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Priority
              </label>
              <select
                disabled={isSubmitting}
                {...register("priority")}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D]"
              >
                {TICKET_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            {/* Initial Status (Create) or Effort (Edit) */}
            {!isEditing ? (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Initial Status
                </label>
                <select
                  disabled={isSubmitting}
                  {...register("status")}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D]"
                >
                  <option value="Backlog">Backlog</option>
                  <option value="To Do">To Do</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Estimated Effort (hours)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={isSubmitting}
                  placeholder="e.g. 4"
                  {...register("estimated_effort")}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#14532D]"
                />
                {errors.estimated_effort && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.estimated_effort.message}
                  </p>
                )}
              </div>
            )}

            {/* Estimated Effort when Creating */}
            {!isEditing && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Estimated Effort (hours)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={isSubmitting}
                  placeholder="e.g. 4"
                  {...register("estimated_effort")}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#14532D]"
                />
                {errors.estimated_effort && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.estimated_effort.message}
                  </p>
                )}
              </div>
            )}

            {/* Parent Ticket */}
            {selectedType !== "Epic" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  {selectedType === "Subtask"
                    ? "Parent Ticket *"
                    : "Parent Epic (optional)"}
                </label>
                <select
                  disabled={!selectedProjectId || isSubmitting}
                  {...register("parent_ticket_id")}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
                >
                  <option value="">
                    {!selectedProjectId
                      ? "Select a project first"
                      : parentCandidates.length === 0
                        ? selectedType === "Subtask"
                          ? "No parent tickets in project"
                          : "No Epics in project"
                        : "None"}
                  </option>
                  {parentCandidates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.ticket_key} — {item.title}
                    </option>
                  ))}
                </select>
                {errors.parent_ticket_id && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.parent_ticket_id.message}
                  </p>
                )}
              </div>
            )}

            {/* Start & Due Dates */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Start Date
              </label>
              <input
                type="date"
                min={todayIso}
                disabled={isSubmitting}
                {...register("start_date")}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Due Date
              </label>
              <input
                type="date"
                min={selectedStartDate || todayIso}
                disabled={isSubmitting}
                {...register("due_date")}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D]"
              />
              {errors.due_date && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.due_date.message}
                </p>
              )}
            </div>

            {/* Assignments (Admin / Project Manager only) */}
            {isAdminOrPM && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Assignee (Developer)
                  </label>
                  <select
                    disabled={
                      !selectedProjectId || membersLoading || isSubmitting
                    }
                    {...register("assignee_id")}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
                  >
                    <option value="">
                      {!selectedProjectId
                        ? "Select a project first"
                        : membersLoading
                          ? "Loading members..."
                          : "Unassigned"}
                    </option>
                    {developers.map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {member.user_name || `User #${member.user_id}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Tester / QA
                  </label>
                  <select
                    disabled={
                      !selectedProjectId || membersLoading || isSubmitting
                    }
                    {...register("tester_id")}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
                  >
                    <option value="">
                      {!selectedProjectId
                        ? "Select a project first"
                        : membersLoading
                          ? "Loading members..."
                          : "Unassigned"}
                    </option>
                    {testers.map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {member.user_name || `User #${member.user_id}`}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Labels */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Labels
              </label>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={labelInput}
                    disabled={isSubmitting}
                    onChange={(event) => setLabelInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addLabel(labelInput);
                      }
                    }}
                    placeholder="Type a label and press Add (e.g. frontend, urgent)"
                    className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#14532D]"
                  />
                </div>

                <button
                  type="button"
                  disabled={!labelInput.trim() || isSubmitting}
                  onClick={() => addLabel(labelInput)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <Plus size={14} />
                  Add
                </button>
              </div>

              {existingLabels.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-gray-400">Existing:</span>
                  {existingLabels.slice(0, 8).map((lbl) => (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => addLabel(lbl.name)}
                      className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-[11px] text-gray-600 hover:border-[#14532D] hover:text-[#14532D]"
                    >
                      + {lbl.name}
                    </button>
                  ))}
                </div>
              )}

              {labels.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {labels.map((label) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 py-1 pl-2.5 pr-1.5 text-xs font-medium text-[#14532D]"
                    >
                      {label}
                      <button
                        type="button"
                        onClick={() => removeLabel(label)}
                        aria-label={`Remove label ${label}`}
                        className="rounded-full p-0.5 hover:bg-green-200"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
            {!isEditing ? (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-600">
                <input
                  type="checkbox"
                  checked={createMore}
                  onChange={(event) => setCreateMore(event.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 accent-[#14532D]"
                />
                Create more
              </label>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                {isSubmitting
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Ticket"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
