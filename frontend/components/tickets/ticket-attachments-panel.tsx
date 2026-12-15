"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import {
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useTicketAttachments } from "@/components/hooks/use-tickets";
import {
  useDeleteTicketAttachment,
  useUploadTicketAttachment,
} from "@/components/hooks/use-ticket-mutations";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import {
  ticketAttachmentsApi,
  type TicketAttachment,
} from "@/lib/api/ticket-attachments";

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

interface TicketAttachmentsPanelProps {
  ticketId: number;
  isDeleted?: boolean;
}

interface PreviewState {
  attachment: TicketAttachment;
  url: string;
  isImage: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploadTime(value: string): string {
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

function isPreviewable(contentType: string | null): boolean {
  return Boolean(contentType && PREVIEWABLE_TYPES.has(contentType));
}

export function TicketAttachmentsPanel({
  ticketId,
  isDeleted = false,
}: TicketAttachmentsPanelProps) {
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";
  const canUpload = !isDeleted && role !== "Viewer" && Boolean(role);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activePreviewUrlRef = useRef<string | null>(null);

  const {
    data: attachments = [],
    isLoading,
    isError,
    error,
  } = useTicketAttachments(ticketId);

  const uploadAttachment = useUploadTicketAttachment(ticketId);
  const deleteAttachment = useDeleteTicketAttachment(ticketId);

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
        extractApiErrorMessage(err, "Failed to upload attachment."),
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handlePreview(attachment: TicketAttachment) {
    setActionError("");
    setPreviewingId(attachment.id);
    try {
      const blob = await ticketAttachmentsApi.fetchAttachmentBlob(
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
        extractApiErrorMessage(err, "Unable to preview this file."),
      );
    } finally {
      setPreviewingId(null);
    }
  }

  async function handleDownload(attachment: TicketAttachment) {
    setActionError("");
    setDownloadingId(attachment.id);
    try {
      const blob = await ticketAttachmentsApi.fetchAttachmentBlob(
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

  async function handleDelete(attachmentId: number) {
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

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Paperclip size={17} className="text-[#14532D]" />
          <h2 className="text-sm font-bold text-gray-900">
            Attachments ({attachments.length})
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploadAttachment.isPending ? (
                <Loader2 size={14} className="animate-spin text-[#14532D]" />
              ) : (
                <Upload size={14} />
              )}
              {uploadAttachment.isPending ? "Uploading..." : "Attach File"}
            </button>
          </div>
        )}
      </div>

      <p className="mt-1 text-[11px] text-gray-400">
        Max 10 MB · PDF, images, Office documents, TXT, CSV, ZIP
      </p>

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
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <Loader2 size={20} className="animate-spin text-[#14532D]" />
            <span className="ml-2 text-sm">Loading attachments...</span>
          </div>
        ) : isError ? (
          <p className="py-4 text-sm text-red-600">
            {extractApiErrorMessage(error, "Unable to load attachments.")}
          </p>
        ) : attachments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center">
            <Paperclip size={22} className="mx-auto text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">
              No files attached to this ticket yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {attachments.map((attachment) => {
              const isUploader =
                Boolean(currentUserId) &&
                attachment.uploaded_by_id === currentUserId;
              const canDelete = !isDeleted && (isAdminOrPM || isUploader);
              const canPreview = isPreviewable(attachment.content_type);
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
                      ) : attachment.content_type === "application/pdf" ? (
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
                        {formatFileSize(attachment.file_size)} · Uploaded by{" "}
                        {attachment.uploaded_by_name ||
                          attachment.uploaded_by_email ||
                          `User #${attachment.uploaded_by_id}`}{" "}
                        · {formatUploadTime(attachment.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {canPreview && (
                      <button
                        type="button"
                        disabled={previewingId === attachment.id}
                        onClick={() => handlePreview(attachment)}
                        title="Preview attachment"
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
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
                      title="Download attachment"
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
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
                        title="Delete attachment"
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
                          onClick={() => handleDelete(attachment.id)}
                          className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {deleteAttachment.isPending
                            ? "Deleting..."
                            : "Confirm"}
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
