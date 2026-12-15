"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  GitBranch,
  History,
  Loader2,
  Pencil,
  RotateCcw,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProject } from "@/components/hooks/use-projects";
import {
  useTicket,
  useTicketActivities,
  useTicketAssignmentHistory,
  useTicketStatusHistory,
  useTickets,
} from "@/components/hooks/use-tickets";
import {
  useDeleteTicket,
  useRestoreTicket,
} from "@/components/hooks/use-ticket-mutations";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
  isTicketOverdue,
} from "@/components/tickets/ticket-badges";
import { TicketAttachmentsPanel } from "@/components/tickets/ticket-attachments-panel";
import { TicketCommentsPanel } from "@/components/tickets/ticket-comments-panel";
import { TicketFormModal } from "@/components/tickets/ticket-form-modal";
import { TicketWorkflowControls } from "@/components/tickets/ticket-workflow-controls";
import { RichTextViewer } from "@/components/ui/rich-text-editor";

type HistoryTab = "activities" | "status" | "assignments";

function formatDateTime(value: string | null): string {
  if (!value) return "Not set";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatActivityTypeLabel(activityType: string): string {
  return activityType
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id ?? "";
  const ticketId = Number(rawId);
  const isValidId = Number.isInteger(ticketId) && ticketId > 0;

  const { data: currentUser } = useCurrentUser();
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";

  const [activeTab, setActiveTab] = useState<HistoryTab>("activities");
  const [activityPage, setActivityPage] = useState(1);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const {
    data: ticket,
    isLoading,
    isError,
    error,
  } = useTicket(ticketId, isValidId);

  const { data: project } = useProject(ticket?.project_id ?? 0);

  const { data: parentTicket } = useTicket(
    ticket?.parent_ticket_id ?? 0,
    Boolean(ticket?.parent_ticket_id),
  );

  const { data: projectTicketsData } = useTickets(
    {
      project_id: ticket?.project_id,
      page_size: 100,
    },
    Boolean(ticket?.project_id),
  );

  const childTickets = useMemo(() => {
    const items = projectTicketsData?.items ?? [];
    if (!ticket) return [];
    return items.filter((item) => item.parent_ticket_id === ticket.id);
  }, [projectTicketsData?.items, ticket]);

  const { data: activitiesData, isLoading: activitiesLoading } =
    useTicketActivities(
      ticketId,
      activityPage,
      15,
      isValidId && Boolean(ticket) && activeTab === "activities",
    );

  const { data: statusHistoryData, isLoading: statusHistoryLoading } =
    useTicketStatusHistory(
      ticketId,
      isValidId && Boolean(ticket) && activeTab === "status",
    );

  const { data: assignmentHistoryData, isLoading: assignmentHistoryLoading } =
    useTicketAssignmentHistory(
      ticketId,
      isValidId && Boolean(ticket) && activeTab === "assignments",
    );

  const deleteTicket = useDeleteTicket();
  const restoreTicket = useRestoreTicket();

  async function handleConfirmDelete() {
    if (!ticket) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await deleteTicket.mutateAsync(ticket.id);
      setBannerSuccess(`Ticket ${ticket.ticket_key} archived (soft-deleted).`);
      setShowDeleteConfirm(false);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to archive ticket."));
    }
  }

  async function handleRestore() {
    if (!ticket) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await restoreTicket.mutateAsync(ticket.id);
      setBannerSuccess(`Ticket ${ticket.ticket_key} restored.`);
    } catch (err) {
      setBannerError(extractApiErrorMessage(err, "Failed to restore ticket."));
    }
  }

  if (!isValidId) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-10 text-center shadow-sm">
        <CircleAlert size={32} className="mx-auto text-red-500" />
        <h1 className="mt-3 text-lg font-bold text-gray-900">
          Invalid Ticket ID
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          The ticket identifier in this URL is not valid.
        </p>
        <Link
          href="/dashboard/tickets"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          <ArrowLeft size={16} />
          Back to Tickets
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
        <Loader2 size={30} className="animate-spin text-[#14532D]" />
        <p className="mt-3 text-sm font-medium text-gray-500">
          Loading ticket details...
        </p>
      </div>
    );
  }

  if (isError || !ticket) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-10 text-center shadow-sm">
        <CircleAlert size={34} className="mx-auto text-red-500" />
        <h1 className="mt-3 text-lg font-bold text-gray-900">
          Unable to load ticket
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {extractApiErrorMessage(
            error,
            "You may not have access to this ticket, or it does not exist.",
          )}
        </p>
        <Link
          href="/dashboard/tickets"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          <ArrowLeft size={16} />
          Back to Tickets
        </Link>
      </div>
    );
  }

  const overdue = isTicketOverdue(ticket);
  const activities = activitiesData?.items ?? [];
  const totalActivityPages = activitiesData?.total_pages ?? 1;
  const statusHistory = statusHistoryData?.items ?? [];
  const assignmentHistory = assignmentHistoryData?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <Link
              href="/dashboard/tickets"
              className="inline-flex items-center gap-1 font-medium text-gray-600 hover:text-[#14532D]"
            >
              <ArrowLeft size={14} />
              Back to Tickets
            </Link>
            <span>/</span>
            <span className="font-mono font-semibold text-gray-700">
              {project
                ? `${project.key} · ${project.name}`
                : `Project #${ticket.project_id}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-green-50 px-2.5 py-1 font-mono text-xs font-bold text-[#14532D]">
              {ticket.ticket_key}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${getTypeBadgeClasses(
                ticket.ticket_type,
              )}`}
            >
              {ticket.ticket_type}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                ticket.status,
              )}`}
            >
              {ticket.status}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getPriorityBadgeClasses(
                ticket.priority,
              )}`}
            >
              {ticket.priority}
            </span>
            {overdue && (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                <AlertTriangle size={12} />
                Overdue
              </span>
            )}
            {ticket.is_deleted && (
              <span className="inline-flex items-center rounded-full border border-red-200 bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                Archived (Deleted)
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            {ticket.title}
          </h1>
        </div>

        {/* Admin / PM Action Buttons */}
        {isAdminOrPM && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!ticket.is_deleted && (
              <button
                type="button"
                onClick={() => {
                  setBannerError("");
                  setIsEditOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Pencil size={15} />
                Edit Ticket
              </button>
            )}

            {!ticket.is_deleted ? (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <Trash2 size={15} />
                Archive
              </button>
            ) : (
              <button
                type="button"
                disabled={restoreTicket.isPending}
                onClick={handleRestore}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
              >
                {restoreTicket.isPending ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <RotateCcw size={15} />
                )}
                Restore Ticket
              </button>
            )}
          </div>
        )}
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
            aria-label="Dismiss success banner"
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
            aria-label="Dismiss error banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Two-Column Main Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2/3 Column: Description, Hierarchy, Labels, Audit Tabs */}
        <div className="space-y-6 lg:col-span-2">
          {/* Description */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900">Description</h2>
            <RichTextViewer
              content={ticket.description}
              emptyText="No description provided for this ticket."
              className="mt-3"
            />

            {/* Labels */}
            {ticket.labels.length > 0 && (
              <div className="mt-5 border-t border-gray-100 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Labels
                </p>
                <div className="flex flex-wrap gap-2">
                  {ticket.labels.map((label) => (
                    <span
                      key={label.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-[#14532D]"
                    >
                      <Tag size={11} />
                      {label.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Parent / Child Hierarchy */}
          {(parentTicket || childTickets.length > 0) && (
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <GitBranch size={16} className="text-[#14532D]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Ticket Hierarchy
                </h2>
              </div>

              {parentTicket && (
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-medium text-gray-500">
                    Parent Ticket
                  </p>
                  <Link
                    href={`/dashboard/tickets/${parentTicket.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50/60 px-3.5 py-2.5 transition-colors hover:border-[#14532D] hover:bg-green-50/40"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        {parentTicket.ticket_key}
                      </span>
                      <span className="truncate text-sm font-medium text-gray-800">
                        {parentTicket.title}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClasses(
                        parentTicket.status,
                      )}`}
                    >
                      {parentTicket.status}
                    </span>
                  </Link>
                </div>
              )}

              {childTickets.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium text-gray-500">
                    Child Tickets ({childTickets.length})
                  </p>
                  <div className="space-y-2">
                    {childTickets.map((child) => (
                      <Link
                        key={child.id}
                        href={`/dashboard/tickets/${child.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-2.5 transition-colors hover:border-[#14532D] hover:bg-green-50/30"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#14532D]">
                            {child.ticket_key}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${getTypeBadgeClasses(
                              child.ticket_type,
                            )}`}
                          >
                            {child.ticket_type}
                          </span>
                          <span className="truncate text-sm text-gray-800">
                            {child.title}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClasses(
                            child.status,
                          )}`}
                        >
                          {child.status}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* Ticket Attachments */}
          <TicketAttachmentsPanel
            ticketId={ticket.id}
            isDeleted={ticket.is_deleted}
          />

          {/* Ticket Comments & @Mentions */}
          <TicketCommentsPanel
            ticketId={ticket.id}
            projectId={ticket.project_id}
            isDeleted={ticket.is_deleted}
          />
          {/* History & Activity Tabs */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex border-b border-gray-200 bg-gray-50/70 px-4">
              <button
                type="button"
                onClick={() => setActiveTab("activities")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${
                  activeTab === "activities"
                    ? "border-[#14532D] text-[#14532D]"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <Activity size={14} />
                Activity Timeline
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("status")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${
                  activeTab === "status"
                    ? "border-[#14532D] text-[#14532D]"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <Clock size={14} />
                Status History
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("assignments")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${
                  activeTab === "assignments"
                    ? "border-[#14532D] text-[#14532D]"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <History size={14} />
                Assignment History
              </button>
            </div>

            <div className="p-5">
              {/* Activity Timeline Tab */}
              {activeTab === "activities" && (
                <div>
                  {activitiesLoading ? (
                    <div className="flex items-center justify-center py-10 text-gray-500">
                      <Loader2
                        size={20}
                        className="animate-spin text-[#14532D]"
                      />
                      <span className="ml-2 text-sm">Loading activity...</span>
                    </div>
                  ) : activities.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {activities.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-4 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                        >
                          <div className="space-y-1">
                            <span className="inline-block rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                              {formatActivityTypeLabel(item.activity_type)}
                            </span>
                            <p className="text-sm text-gray-800">
                              {item.description}
                            </p>
                            <p className="text-xs text-gray-500">
                              By {item.user_name || item.user_email || "System"}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs text-gray-400">
                            {formatDateTime(item.created_at)}
                          </span>
                        </div>
                      ))}

                      {totalActivityPages > 1 && (
                        <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                          <span className="text-xs text-gray-500">
                            Page {activityPage} of {totalActivityPages}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={activityPage <= 1}
                              onClick={() =>
                                setActivityPage((prev) => Math.max(1, prev - 1))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                              <ChevronLeft size={13} />
                              Prev
                            </button>
                            <button
                              type="button"
                              disabled={activityPage >= totalActivityPages}
                              onClick={() =>
                                setActivityPage((prev) =>
                                  Math.min(totalActivityPages, prev + 1),
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                              Next
                              <ChevronRight size={13} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Status History Tab */}
              {activeTab === "status" && (
                <div>
                  {statusHistoryLoading ? (
                    <div className="flex items-center justify-center py-10 text-gray-500">
                      <Loader2
                        size={20}
                        className="animate-spin text-[#14532D]"
                      />
                      <span className="ml-2 text-sm">
                        Loading status history...
                      </span>
                    </div>
                  ) : statusHistory.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500">
                      No status transitions recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {statusHistory.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/50 p-3 sm:flex-row sm:items-center"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                                item.old_status,
                              )}`}
                            >
                              {item.old_status}
                            </span>
                            <span className="text-xs text-gray-400">→</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClasses(
                                item.new_status,
                              )}`}
                            >
                              {item.new_status}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500">
                            <span className="font-medium text-gray-700">
                              {item.changed_by_name}
                            </span>{" "}
                            · {formatDateTime(item.changed_at)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Assignment History Tab */}
              {activeTab === "assignments" && (
                <div>
                  {assignmentHistoryLoading ? (
                    <div className="flex items-center justify-center py-10 text-gray-500">
                      <Loader2
                        size={20}
                        className="animate-spin text-[#14532D]"
                      />
                      <span className="ml-2 text-sm">
                        Loading assignment history...
                      </span>
                    </div>
                  ) : assignmentHistory.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500">
                      No assignment changes recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {assignmentHistory.map((item) => (
                        <div
                          key={item.id}
                          className="space-y-1.5 rounded-lg border border-gray-100 bg-gray-50/50 p-3 text-xs"
                        >
                          {item.old_assignee_id !== item.new_assignee_id && (
                            <p className="text-gray-700">
                              <span className="font-semibold">Developer:</span>{" "}
                              {item.old_assignee_name || "Unassigned"} →{" "}
                              <span className="font-semibold text-gray-900">
                                {item.new_assignee_name || "Unassigned"}
                              </span>
                            </p>
                          )}
                          {item.old_tester_id !== item.new_tester_id && (
                            <p className="text-gray-700">
                              <span className="font-semibold">
                                Tester / QA:
                              </span>{" "}
                              {item.old_tester_name || "Unassigned"} →{" "}
                              <span className="font-semibold text-gray-900">
                                {item.new_tester_name || "Unassigned"}
                              </span>
                            </p>
                          )}
                          <p className="text-gray-500">
                            Updated by{" "}
                            <span className="font-medium text-gray-700">
                              {item.changed_by_name}
                            </span>{" "}
                            · {formatDateTime(item.changed_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right 1/3 Column: Workflow Controls + People & Schedule Details */}
        <div className="space-y-4">
          <TicketWorkflowControls
            ticket={ticket}
            onSuccessMessage={(msg) => setBannerSuccess(msg)}
            onErrorMessage={(msg) => setBannerError(msg)}
          />

          {/* People Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <User size={16} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">People</h2>
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Assignee</dt>
                <dd className="font-semibold text-gray-900">
                  {ticket.assignee_name || "Unassigned"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Tester / QA</dt>
                <dd className="font-semibold text-gray-900">
                  {ticket.tester_name || "Unassigned"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Reporter</dt>
                <dd className="font-medium text-gray-800">
                  {ticket.reporter_name || `User #${ticket.reporter_id}`}
                </dd>
              </div>
              {ticket.completed_at && (
                <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                  <dt className="text-gray-500">Completed By</dt>
                  <dd className="font-semibold text-green-700">
                    {ticket.completed_by_name ||
                      (ticket.completed_by_id
                        ? `User #${ticket.completed_by_id}`
                        : "Done")}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Dates & Effort Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                Schedule & Tracking
              </h2>
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Start Date</dt>
                <dd className="font-medium text-gray-800">
                  {formatShortDate(ticket.start_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Due Date</dt>
                <dd
                  className={`font-semibold ${
                    overdue ? "text-red-600" : "text-gray-800"
                  }`}
                >
                  {formatShortDate(ticket.due_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Estimated Effort</dt>
                <dd className="font-medium text-gray-800">
                  {ticket.estimated_effort !== null
                    ? `${ticket.estimated_effort} hours`
                    : "Not estimated"}
                </dd>
              </div>
              {ticket.completed_at && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-gray-500">Completed At</dt>
                  <dd className="font-medium text-green-700">
                    {formatDateTime(ticket.completed_at)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                <dt className="text-gray-500">Created</dt>
                <dd className="text-gray-600">
                  {formatDateTime(ticket.created_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-gray-500">Updated</dt>
                <dd className="text-gray-600">
                  {formatDateTime(ticket.updated_at)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditOpen && (
        <TicketFormModal
          key={`detail-edit-${ticket.id}`}
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          editingTicket={ticket}
          onSuccessMessage={(message) => setBannerSuccess(message)}
        />
      )}

      {/* Soft Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Archive Ticket {ticket.ticket_key}?
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Are you sure you want to soft-delete{" "}
                  <span className="font-medium text-gray-900">
                    {ticket.title}
                  </span>
                  ? Admins and Project Managers can restore it later.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleteTicket.isPending}
                onClick={() => setShowDeleteConfirm(false)}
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
