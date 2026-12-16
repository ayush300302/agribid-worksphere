"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CircleAlert,
  Clock,
  Download,
  Eye,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import {
  useProjectAttachments,
  useProjectMembers,
  useProjectOverview,
} from "@/components/hooks/use-projects";
import {
  useDeleteProjectAttachment,
  useUploadProjectAttachment,
} from "@/components/hooks/use-project-mutations";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
} from "@/components/tickets/ticket-badges";
import {
  projectAttachmentsApi,
  type ProjectAttachment,
} from "@/lib/api/project-attachments";
import type {
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@/lib/api/tickets";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".txt",
  ".csv",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".zip",
];

const PREVIEWABLE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

interface PreviewState {
  attachment: ProjectAttachment;
  url: string;
  isImage: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(value: string): string {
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

function formatActivityLabel(activityType: string): string {
  return activityType
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getProjectStatusBadge(status: string): string {
  switch (status) {
    case "Active":
      return "border-green-200 bg-green-100 text-green-800";
    case "Planning":
      return "border-blue-200 bg-blue-100 text-blue-800";
    case "On Hold":
      return "border-amber-200 bg-amber-100 text-amber-800";
    case "Completed":
      return "border-emerald-200 bg-emerald-100 text-emerald-800";
    case "Archived":
    default:
      return "border-gray-200 bg-gray-100 text-gray-600";
  }
}

export default function ProjectOverviewPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id ?? "";
  const projectId = Number(rawId);
  const isValidId = Number.isInteger(projectId) && projectId > 0;

  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activePreviewUrlRef = useRef<string | null>(null);

  const {
    data: overview,
    isLoading,
    isError,
    error,
  } = useProjectOverview(isValidId ? projectId : 0);

  const { data: projectMembers = [] } = useProjectMembers(
    isValidId ? projectId : 0,
  );
  const { data: attachments = [], isLoading: attachmentsLoading } =
    useProjectAttachments(isValidId ? projectId : 0);

  const uploadAttachment = useUploadProjectAttachment(projectId);
  const deleteAttachment = useDeleteProjectAttachment(projectId);

  const [actionError, setActionError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewingId, setPreviewingId] = useState<number | null>(null);
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);

  useEffect(() => {
    return () => {
      if (activePreviewUrlRef.current) {
        URL.revokeObjectURL(activePreviewUrlRef.current);
      }
    };
  }, []);

  const activeMembers = useMemo(
    () => projectMembers.filter((member) => member.left_at === null),
    [projectMembers],
  );

  function closePreview() {
    if (activePreviewUrlRef.current) {
      URL.revokeObjectURL(activePreviewUrlRef.current);
      activePreviewUrlRef.current = null;
    }
    setPreviewState(null);
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setActionError("");
    const lowerName = file.name.toLowerCase();
    const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );

    if (!hasValidExtension) {
      setActionError(
        "Unsupported file type. Allowed: PDF, images, Office docs, TXT, CSV, ZIP.",
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setActionError("File size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }

    try {
      await uploadAttachment.mutateAsync(file);
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, "Failed to upload project attachment."),
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handlePreview(attachment: ProjectAttachment) {
    setActionError("");
    setPreviewingId(attachment.id);
    try {
      const blob = await projectAttachmentsApi.fetchAttachmentBlob(
        attachment.id,
        "preview",
      );
      if (activePreviewUrlRef.current) {
        URL.revokeObjectURL(activePreviewUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(blob);
      activePreviewUrlRef.current = objectUrl;
      setPreviewState({
        attachment,
        url: objectUrl,
        isImage: Boolean(attachment.content_type?.startsWith("image/")),
      });
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, "Unable to preview this attachment."),
      );
    } finally {
      setPreviewingId(null);
    }
  }

  async function handleDownload(attachment: ProjectAttachment) {
    setActionError("");
    setDownloadingId(attachment.id);
    try {
      const blob = await projectAttachmentsApi.fetchAttachmentBlob(
        attachment.id,
        "download",
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = attachment.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, "Failed to download attachment."),
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDeleteAttachment(attachmentId: number) {
    setActionError("");
    try {
      await deleteAttachment.mutateAsync(attachmentId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, "Failed to delete attachment."),
      );
    }
  }

  if (!isValidId) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-10 text-center shadow-sm">
        <CircleAlert size={32} className="mx-auto text-red-500" />
        <h1 className="mt-3 text-lg font-bold text-gray-900">
          Invalid Project ID
        </h1>
        <Link
          href="/dashboard/projects"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          <ArrowLeft size={16} />
          Back to Projects
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
        <Loader2 size={30} className="animate-spin text-[#14532D]" />
        <p className="mt-3 text-sm font-medium text-gray-500">
          Loading project overview...
        </p>
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-10 text-center shadow-sm">
        <CircleAlert size={34} className="mx-auto text-red-500" />
        <h1 className="mt-3 text-lg font-bold text-gray-900">
          Unable to load project overview
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {extractApiErrorMessage(
            error,
            "You may not have access to this project.",
          )}
        </p>
        <Link
          href="/dashboard/projects"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          <ArrowLeft size={16} />
          Back to Projects
        </Link>
      </div>
    );
  }

  const { project } = overview;
  const isArchivedProject = project.status === "Archived";
  const canUpload = !isArchivedProject && role !== "Viewer" && Boolean(role);

  const statusEntries = Object.entries(overview.tickets_by_status);
  const priorityEntries = Object.entries(overview.tickets_by_priority);
  const typeEntries = Object.entries(overview.tickets_by_type);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-[#14532D]"
          >
            <ArrowLeft size={14} />
            Back to Projects
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-green-50 px-2.5 py-1 font-mono text-xs font-bold text-[#14532D]">
              {project.key}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              {project.name}
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getProjectStatusBadge(
                project.status,
              )}`}
            >
              {project.status}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-500">
            <span>
              Manager:{" "}
              <strong className="font-medium text-gray-800">
                {project.project_manager_name ||
                  `User #${project.project_manager_id}`}
              </strong>
            </span>
            <span>
              Team:{" "}
              <strong className="font-medium text-gray-800">
                {project.team_name || `Team #${project.team_id}`}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar size={13} />
              {formatShortDate(project.start_date)} –{" "}
              {formatShortDate(project.end_date)}
            </span>
          </div>

          {project.description && (
            <RichTextViewer
              content={project.description}
              className="max-w-3xl pt-1 text-gray-600"
            />
          )}
        </div>

        <Link
          href="/dashboard/tickets"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          <FolderKanban size={16} />
          View Tickets
        </Link>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Total Tickets</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {overview.total_tickets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-gray-500">Completed</p>
            <CheckCircle2 size={15} className="text-green-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-green-700">
            {overview.completed_tickets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-gray-500">Pending</p>
            <Clock size={15} className="text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">
            {overview.pending_tickets}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-gray-500">Overdue</p>
            <AlertTriangle size={15} className="text-red-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {overview.overdue_tickets}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:col-span-1">
          <p className="text-xs font-medium text-gray-500">Completion</p>
          <p className="mt-2 text-2xl font-bold text-[#14532D]">
            {overview.completion_percentage.toFixed(1)}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-[#14532D] transition-all"
              style={{
                width: `${Math.min(100, Math.max(0, overview.completion_percentage))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* By Status */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-gray-900">By Status</h2>
          {statusEntries.length === 0 ? (
            <p className="mt-4 text-xs text-gray-400">No tickets yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {statusEntries.map(([statusName, count]) => (
                <div
                  key={statusName}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span
                    className={`rounded-full border px-2 py-0.5 font-medium ${getStatusBadgeClasses(
                      statusName as TicketStatus,
                    )}`}
                  >
                    {statusName}
                  </span>
                  <span className="font-semibold text-gray-800">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* By Priority */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-gray-900">By Priority</h2>
          {priorityEntries.length === 0 ? (
            <p className="mt-4 text-xs text-gray-400">No tickets yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {priorityEntries.map(([priorityName, count]) => (
                <div
                  key={priorityName}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span
                    className={`rounded-full border px-2 py-0.5 font-medium ${getPriorityBadgeClasses(
                      priorityName as TicketPriority,
                    )}`}
                  >
                    {priorityName}
                  </span>
                  <span className="font-semibold text-gray-800">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* By Type */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-gray-900">By Type</h2>
          {typeEntries.length === 0 ? (
            <p className="mt-4 text-xs text-gray-400">No tickets yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {typeEntries.map(([typeName, count]) => (
                <div
                  key={typeName}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span
                    className={`rounded border px-2 py-0.5 font-medium ${getTypeBadgeClasses(
                      typeName as TicketType,
                    )}`}
                  >
                    {typeName}
                  </span>
                  <span className="font-semibold text-gray-800">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Grid: Attachments + Recent Activity & Members */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Project Attachments */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Paperclip size={17} className="text-[#14532D]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Project Attachments ({attachments.length})
                </h2>
              </div>

              {canUpload && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED_EXTENSIONS.join(",")}
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadAttachment.isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                  >
                    {uploadAttachment.isPending ? (
                      <Loader2
                        size={14}
                        className="animate-spin text-[#14532D]"
                      />
                    ) : (
                      <Upload size={14} />
                    )}
                    {uploadAttachment.isPending
                      ? "Uploading..."
                      : "Upload File"}
                  </button>
                </div>
              )}
            </div>

            {actionError && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError("")}
                  className="text-red-500 hover:text-red-700"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="mt-4">
              {attachmentsLoading ? (
                <div className="flex items-center justify-center py-8 text-gray-500">
                  <Loader2 size={20} className="animate-spin text-[#14532D]" />
                  <span className="ml-2 text-sm">Loading attachments...</span>
                </div>
              ) : attachments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center">
                  <Paperclip size={22} className="mx-auto text-gray-300" />
                  <p className="mt-2 text-sm text-gray-500">
                    No project documents uploaded yet.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                  {attachments.map((attachment) => {
                    const isUploader =
                      Boolean(currentUserId) &&
                      attachment.uploaded_by_id === currentUserId;
                    const canDelete =
                      !isArchivedProject && (isAdminOrPM || isUploader);
                    const canPreview = Boolean(
                      attachment.content_type &&
                      PREVIEWABLE_TYPES.has(attachment.content_type),
                    );
                    const isImage = Boolean(
                      attachment.content_type?.startsWith("image/"),
                    );
                    const isConfirming = confirmDeleteId === attachment.id;

                    return (
                      <div
                        key={attachment.id}
                        className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-[#14532D]">
                            {isImage ? (
                              <ImageIcon size={17} />
                            ) : attachment.content_type ===
                              "application/pdf" ? (
                              <FileText size={17} />
                            ) : (
                              <Paperclip size={17} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">
                              {attachment.filename}
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {formatFileSize(attachment.file_size)} ·{" "}
                              {attachment.uploaded_by_name ||
                                `User #${attachment.uploaded_by_id}`}{" "}
                              · {formatDateTime(attachment.created_at)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {canPreview && (
                            <button
                              type="button"
                              disabled={previewingId === attachment.id}
                              onClick={() => handlePreview(attachment)}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              {previewingId === attachment.id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Eye size={13} />
                              )}
                              Preview
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={downloadingId === attachment.id}
                            onClick={() => handleDownload(attachment)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                          >
                            {downloadingId === attachment.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Download size={13} />
                            )}
                            Download
                          </button>

                          {canDelete && !isConfirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(attachment.id)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}

                          {canDelete && isConfirming && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deleteAttachment.isPending}
                                onClick={() =>
                                  handleDeleteAttachment(attachment.id)
                                }
                                className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Ticket Activities */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Activity size={17} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                Recent Project Activity
              </h2>
            </div>

            {overview.recent_activities.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">
                No recent ticket activity in this project yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {overview.recent_activities.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 border-b border-gray-100 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dashboard/tickets/${item.ticket_id}`}
                          className="font-mono text-xs font-semibold text-[#14532D] hover:underline"
                        >
                          {item.ticket_key}
                        </Link>
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                          {formatActivityLabel(item.activity_type)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-800">
                        {item.description}
                      </p>
                      <p className="text-xs text-gray-500">
                        By {item.user_name || "System"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400">
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Project Members Sidebar */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:self-start">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                Project Members ({overview.member_count})
              </h2>
            </div>
          </div>

          {activeMembers.length === 0 ? (
            <p className="mt-4 text-xs text-gray-500">
              No active members assigned yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {activeMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-900">
                      {member.user_name || `User #${member.user_id}`}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {member.role || "Member"}
                    </p>
                  </div>

                  {member.can_create_tickets && (
                    <span
                      title="Allowed to create tickets"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-semibold text-[#14532D]"
                    >
                      <ShieldCheck size={11} />
                      Can Create
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline Preview Modal */}
      {previewState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-gray-900">
                  {previewState.attachment.filename}
                </h3>
                <p className="text-xs text-gray-500">
                  {formatFileSize(previewState.attachment.file_size)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewState.attachment)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Download size={14} />
                  Download
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-gray-100 p-4">
              {previewState.isImage ? (
                <Image
                  src={previewState.url}
                  alt={previewState.attachment.filename}
                  width={1200}
                  height={900}
                  unoptimized
                  className="mx-auto max-h-[72vh] w-auto rounded-lg object-contain shadow-sm"
                />
              ) : (
                <iframe
                  src={previewState.url}
                  title={previewState.attachment.filename}
                  className="h-[72vh] w-full rounded-lg border border-gray-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
