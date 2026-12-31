"use client";

import { Loader2, X } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { EditUserFormValues } from "@/schemas/user-management.schema";
import {
  ACCOUNT_STATUSES,
  USER_ROLES,
  type User,
} from "@/types/user-management.types";

interface EditUserModalProps {
  user: User;
  register: UseFormRegister<EditUserFormValues>;
  errors: FieldErrors<EditUserFormValues>;
  formError: string;
  isPending: boolean;
  isValid: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function EditUserModal({
  user,
  register,
  errors,
  formError,
  isPending,
  isValid,
  onClose,
  onSubmit,
}: EditUserModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Edit User</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Editing User ID #{user.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close edit form"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4 p-6">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="edit-user-name"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-user-name"
              type="text"
              {...register("full_name")}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:ring-2 ${
                errors.full_name
                  ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                  : "border-gray-200 focus:border-[#14532D] focus:ring-green-100"
              }`}
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-red-600">
                {errors.full_name.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-user-email"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-user-email"
              type="email"
              {...register("email")}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:ring-2 ${
                errors.email
                  ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                  : "border-gray-200 focus:border-[#14532D] focus:ring-green-100"
              }`}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-user-role"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Role <span className="text-red-500">*</span>
              </label>
              <select
                id="edit-user-role"
                {...register("role")}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-user-status"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Account Status <span className="text-red-500">*</span>
              </label>
              <select
                id="edit-user-status"
                {...register("account_status")}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
              >
                {ACCOUNT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !isValid}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending && <Loader2 size={15} className="animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
