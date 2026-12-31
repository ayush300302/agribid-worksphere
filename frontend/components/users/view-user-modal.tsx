"use client";

import {
  Copy,
  FolderKanban,
  Loader2,
  Mail,
  Send,
  Users as UsersIcon,
  X,
} from "lucide-react";
import type { UserDetail } from "@/types/user-management.types";

function formatDateTime(value?: string | null): string {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusClasses(status: string): string {
  switch (status) {
    case "Active":
      return "bg-green-50 text-green-700";
    case "Pending":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-red-50 text-red-700";
  }
}

interface ViewUserModalProps {
  detail: UserDetail | null;
  isLoading: boolean;
  isResending: boolean;
  devInviteUrl: string | null;
  onResendInvite: (userId: number) => void;
  onCopyInvite: (url: string) => void;
  onClose: () => void;
}

export function ViewUserModal({
  detail,
  isLoading,
  isResending,
  devInviteUrl,
  onResendInvite,
  onCopyInvite,
  onClose,
}: ViewUserModalProps) {
  const status =
    detail?.account_status || (detail?.is_active ? "Active" : "Inactive");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              User Details
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Read-only account overview
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close details"
          >
            <X size={19} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {isLoading || !detail ? (
            <div className="flex items-center justify-center py-12 text-sm text-gray-500">
              <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
              Loading user details...
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 bg-gray-50 p-4">
                <div>
                  <p className="text-base font-bold text-gray-900">
                    {detail.full_name}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-gray-600">
                    <Mail size={13} />
                    {detail.email}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClasses(status)}`}
                >
                  {status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-xs text-gray-400">User ID</p>
                  <p className="mt-1 font-mono font-semibold text-gray-900">
                    #{detail.id}
                  </p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-xs text-gray-400">Assigned Role</p>
                  <p className="mt-1 font-semibold text-gray-900">
                    {detail.role}
                  </p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-xs text-gray-400">Created At</p>
                  <p className="mt-1 text-xs font-medium text-gray-800">
                    {formatDateTime(detail.created_at)}
                  </p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="text-xs text-gray-400">Updated At</p>
                  <p className="mt-1 text-xs font-medium text-gray-800">
                    {formatDateTime(detail.updated_at)}
                  </p>
                </div>
                <div className="col-span-2 rounded-lg border border-gray-100 p-3">
                  <p className="text-xs text-gray-400">Last Login</p>
                  <p className="mt-1 text-xs font-medium text-gray-800">
                    {formatDateTime(detail.last_login_at)}
                  </p>
                </div>
              </div>

              {status === "Pending" && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-900">
                      Pending Account Activation
                    </p>
                    <button
                      type="button"
                      disabled={isResending}
                      onClick={() => onResendInvite(detail.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                    >
                      {isResending ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Send size={13} />
                      )}
                      Resend Invite
                    </button>
                  </div>

                  {devInviteUrl && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white p-2">
                      <code className="min-w-0 flex-1 truncate text-[11px] text-gray-700">
                        {devInviteUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => onCopyInvite(devInviteUrl)}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-gray-100 px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-200"
                      >
                        <Copy size={12} />
                        Copy
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                    <UsersIcon size={14} className="text-[#14532D]" />
                    Teams ({detail.teams.length})
                  </p>
                  {detail.teams.length === 0 ? (
                    <p className="text-xs text-gray-400">No teams assigned</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {detail.teams.map((t) => (
                        <span
                          key={t.id}
                          className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-[#14532D]"
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-gray-100 p-3">
                  <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                    <FolderKanban size={14} className="text-[#14532D]" />
                    Projects ({detail.projects.length})
                  </p>
                  {detail.projects.length === 0 ? (
                    <p className="text-xs text-gray-400">
                      No projects assigned
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {detail.projects.map((p) => (
                        <span
                          key={p.id}
                          className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700"
                        >
                          {p.key} — {p.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
