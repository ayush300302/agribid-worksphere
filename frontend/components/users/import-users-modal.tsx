"use client";

import {
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import type {
  ExcelConfirmResponse,
  ExcelPreviewResponse,
} from "@/types/user-management.types";

function getActionBadge(action: string): string {
  switch (action) {
    case "create":
      return "bg-blue-50 text-blue-700";
    case "update":
      return "bg-amber-50 text-amber-700";
    case "unchanged":
      return "bg-gray-100 text-gray-600";
    default:
      return "bg-red-50 text-red-700";
  }
}

interface ImportUsersModalProps {
  preview: ExcelPreviewResponse | null;
  result: ExcelConfirmResponse | null;
  sendInvites: boolean;
  isPreviewing: boolean;
  isConfirming: boolean;
  error: string;
  onToggleSendInvites: (checked: boolean) => void;
  onSelectFile: (file: File) => void;
  onConfirm: () => void;
  onReset: () => void;
  onCopyInvite: (url: string) => void;
  onClose: () => void;
}

export function ImportUsersModal({
  preview,
  result,
  sendInvites,
  isPreviewing,
  isConfirming,
  error,
  onToggleSendInvites,
  onSelectFile,
  onConfirm,
  onReset,
  onCopyInvite,
  onClose,
}: ImportUsersModalProps) {
  const actionableCount = preview
    ? preview.summary.create + preview.summary.update
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="text-[#14532D]" size={21} />
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Import Users from Excel
              </h2>
              <p className="text-xs text-gray-500">
                Upload an .xlsx file to preview creates &amp; updates before
                saving to PostgreSQL.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPreviewing || isConfirming}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close import modal"
          >
            <X size={19} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {result ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-green-800">
                  <CheckCircle2 size={18} />
                  Import Completed
                </div>
                <p className="mt-1 text-xs text-green-700">
                  Created: <strong>{result.created_count}</strong> · Updated:{" "}
                  <strong>{result.updated_count}</strong> · Skipped:{" "}
                  <strong>{result.skipped_count}</strong>
                </p>
              </div>

              {result.errors.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-xs font-semibold text-red-800">
                    Row Errors ({result.errors.length})
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-red-700">
                    {result.errors.map((e, i) => (
                      <li key={i}>
                        Row {e.row_number} ({e.email}): {e.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.dev_invite_links.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-semibold text-amber-900">
                    Dev Invitation Links (SMTP not configured)
                  </p>
                  <div className="mt-2 space-y-2">
                    {result.dev_invite_links.map((item) => (
                      <div
                        key={item.email}
                        className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white p-2 text-xs"
                      >
                        <span className="shrink-0 font-semibold text-gray-800">
                          {item.email}
                        </span>
                        <code className="min-w-0 flex-1 truncate text-[11px] text-gray-500">
                          {item.invite_url}
                        </code>
                        <button
                          type="button"
                          onClick={() => onCopyInvite(item.invite_url)}
                          className="inline-flex shrink-0 items-center gap-1 rounded bg-gray-100 px-2 py-1 text-[11px] font-medium hover:bg-gray-200"
                        >
                          <Copy size={12} />
                          Copy
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onReset}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Upload Another
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-green-800"
                >
                  Done
                </button>
              </div>
            </div>
          ) : !preview ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
                <p className="font-semibold text-gray-800">
                  Expected Columns (.xlsx):
                </p>
                <p className="mt-1">
                  <strong>User ID</strong> (leave blank for new users; include
                  ID to update existing users), <strong>Full Name</strong>,{" "}
                  <strong>Email</strong>, <strong>Role</strong>,{" "}
                  <strong>Account Status</strong> (Active / Inactive / Pending).
                </p>
                <p className="mt-1 text-gray-500">
                  Do NOT include passwords or secrets. New users start as{" "}
                  <strong>Pending</strong> and receive an activation link.
                </p>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-12 text-center transition hover:border-[#14532D] hover:bg-green-50/30">
                {isPreviewing ? (
                  <>
                    <Loader2
                      size={28}
                      className="animate-spin text-[#14532D]"
                    />
                    <span className="mt-2 text-sm font-medium text-gray-700">
                      Validating workbook...
                    </span>
                  </>
                ) : (
                  <>
                    <Upload size={28} className="text-[#14532D]" />
                    <span className="mt-2 text-sm font-semibold text-gray-900">
                      Click to choose an .xlsx file
                    </span>
                    <span className="mt-1 text-xs text-gray-500">
                      Validating &amp; previewing makes no changes to your
                      database.
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  disabled={isPreviewing}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onSelectFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-blue-50 p-3 text-center">
                  <p className="text-xl font-bold text-blue-700">
                    {preview.summary.create}
                  </p>
                  <p className="text-[11px] font-medium text-blue-700">
                    To Create
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3 text-center">
                  <p className="text-xl font-bold text-amber-700">
                    {preview.summary.update}
                  </p>
                  <p className="text-[11px] font-medium text-amber-700">
                    To Update
                  </p>
                </div>
                <div className="rounded-lg bg-gray-100 p-3 text-center">
                  <p className="text-xl font-bold text-gray-700">
                    {preview.summary.unchanged}
                  </p>
                  <p className="text-[11px] font-medium text-gray-600">
                    Unchanged
                  </p>
                </div>
                <div className="rounded-lg bg-red-50 p-3 text-center">
                  <p className="text-xl font-bold text-red-700">
                    {preview.summary.error}
                  </p>
                  <p className="text-[11px] font-medium text-red-700">Errors</p>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-gray-200">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="sticky top-0 bg-gray-50 text-[11px] uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2.5">Row</th>
                      <th className="px-3 py-2.5">Action</th>
                      <th className="px-3 py-2.5">User ID</th>
                      <th className="px-3 py-2.5">Name / Email</th>
                      <th className="px-3 py-2.5">Role / Status</th>
                      <th className="px-3 py-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {preview.rows.map((r) => (
                      <tr key={r.row_number}>
                        <td className="px-3 py-2 text-gray-500">
                          {r.row_number}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${getActionBadge(r.action)}`}
                          >
                            {r.action}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-gray-700">
                          {r.user_id ?? "New"}
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-gray-900">
                            {r.full_name || "—"}
                          </p>
                          <p className="text-[11px] text-gray-500">{r.email}</p>
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {r.role} · {r.account_status}
                        </td>
                        <td className="px-3 py-2 text-[11px]">
                          {r.errors.length > 0 ? (
                            <span className="text-red-600">
                              {r.errors.join("; ")}
                            </span>
                          ) : r.changes.length > 0 ? (
                            <span className="text-amber-700">
                              {r.changes.join(" | ")}
                            </span>
                          ) : (
                            <span className="text-gray-400">
                              {r.action === "create"
                                ? "Will invite as Pending"
                                : "No changes"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {preview.summary.create > 0 && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={sendInvites}
                    onChange={(e) => onToggleSendInvites(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 accent-[#14532D]"
                  />
                  Send activation invitation emails to newly created users
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={onReset}
                  disabled={isConfirming}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Choose Different File
                </button>
                <button
                  type="button"
                  disabled={actionableCount === 0 || isConfirming}
                  onClick={onConfirm}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isConfirming && (
                    <Loader2 size={15} className="animate-spin" />
                  )}
                  Confirm Import ({actionableCount})
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
