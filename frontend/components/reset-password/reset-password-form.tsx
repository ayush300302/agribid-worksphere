"use client";

import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { PasswordInput } from "@/components/ui/password-input";
import type { ResetPasswordFormValues } from "@/schemas/reset-password.schema";

interface ResetPasswordFormProps {
  register: UseFormRegister<ResetPasswordFormValues>;
  errors: FieldErrors<ResetPasswordFormValues>;
  errorMsg: string;
  isSubmitting: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function ResetPasswordForm({
  register,
  errors,
  errorMsg,
  isSubmitting,
  isValid,
  onSubmit,
}: ResetPasswordFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div>
        <label
          htmlFor="reset-new-password"
          className="mb-1.5 block text-xs font-medium text-gray-700"
        >
          New Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="reset-new-password"
          {...register("newPassword")}
          placeholder="Minimum 8 characters"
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
          htmlFor="reset-confirm-password"
          className="mb-1.5 block text-xs font-medium text-gray-700"
        >
          Confirm New Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="reset-confirm-password"
          {...register("confirmPassword")}
          placeholder="Re-enter password"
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
        disabled={isSubmitting || !isValid}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <KeyRound size={15} />
        )}
        Reset Password
      </button>

      <div className="pt-2 text-center">
        <Link
          href="/login"
          className="text-xs font-medium text-gray-500 hover:text-[#14532D]"
        >
          Back to Sign In
        </Link>
      </div>
    </form>
  );
}
