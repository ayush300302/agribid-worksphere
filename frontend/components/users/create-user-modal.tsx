"use client";

import { Mail, X } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { CreateUserFormValues } from "@/schemas/user-management.schema";
import { USER_ROLES } from "@/types/user-management.types";

interface CreateUserModalProps {
  register: UseFormRegister<CreateUserFormValues>;
  errors: FieldErrors<CreateUserFormValues>;
  formError: string;
  isPending: boolean;
  isValid: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function CreateUserModal({
  register,
  errors,
  formError,
  isPending,
  isValid,
  onClose,
  onSubmit,
}: CreateUserModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Invite New User
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Add a member and send an email link to set their password.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close form"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-5 p-6">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="user-full-name"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="user-full-name"
              type="text"
              {...register("full_name")}
              placeholder="Enter full name"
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
              htmlFor="user-email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="user-email"
              type="email"
              {...register("email")}
              placeholder="name@example.com"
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

          <div>
            <label
              htmlFor="user-role"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Workspace Role <span className="text-red-500">*</span>
            </label>
            <select
              id="user-role"
              {...register("role")}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
            >
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            {errors.role && (
              <p className="mt-1 text-xs text-red-600">{errors.role.message}</p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs text-green-800">
            <Mail size={15} className="mt-0.5 shrink-0" />
            <span>
              The account starts as <strong>Pending</strong>. An activation
              email will be sent so the user can set their own password.
            </span>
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
              className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Sending Invite..." : "Create & Send Invite"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
