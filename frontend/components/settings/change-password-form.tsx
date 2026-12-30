"use client";

import { KeyRound, Loader2 } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { PasswordInput } from "@/components/ui/password-input";
import type { ChangePasswordFormValues } from "@/schemas/settings.schema";

interface ChangePasswordFormProps {
  register: UseFormRegister<ChangePasswordFormValues>;
  errors: FieldErrors<ChangePasswordFormValues>;
  serverError: string;
  isPending: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function ChangePasswordForm({
  register,
  errors,
  serverError,
  isPending,
  isValid,
  onSubmit,
}: ChangePasswordFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <KeyRound size={16} className="text-[#14532D]" />
        <h2 className="text-sm font-bold text-gray-900">Change Password</h2>
      </div>

      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {serverError}
        </div>
      )}

      <div>
        <label
          htmlFor="settings-current-password"
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          Current Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="settings-current-password"
          {...register("currentPassword")}
          className={`w-full rounded-lg border px-3 py-2 text-sm text-gray-800 outline-none ${
            errors.currentPassword
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.currentPassword && (
          <p className="mt-1 text-xs text-red-600">
            {errors.currentPassword.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="settings-new-password"
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          New Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="settings-new-password"
          {...register("newPassword")}
          className={`w-full rounded-lg border px-3 py-2 text-sm text-gray-800 outline-none ${
            errors.newPassword
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.newPassword && (
          <p className="mt-1 text-xs text-red-600">
            {errors.newPassword.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="settings-confirm-password"
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          Confirm New Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="settings-confirm-password"
          {...register("confirmPassword")}
          className={`w-full rounded-lg border px-3 py-2 text-sm text-gray-800 outline-none ${
            errors.confirmPassword
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.confirmPassword && (
          <p className="mt-1 text-xs text-red-600">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending || !isValid}
        className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <KeyRound size={14} />
        )}
        Update Password
      </button>
    </form>
  );
}
