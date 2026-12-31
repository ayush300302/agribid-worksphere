"use client";

import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { PasswordInput } from "@/components/ui/password-input";
import type { AcceptInviteFormValues } from "@/schemas/user-management.schema";

interface AcceptInviteFormProps {
  register: UseFormRegister<AcceptInviteFormValues>;
  errors: FieldErrors<AcceptInviteFormValues>;
  errorMsg: string;
  isSubmitting: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function AcceptInviteForm({
  register,
  errors,
  errorMsg,
  isSubmitting,
  isValid,
  onSubmit,
}: AcceptInviteFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <p className="text-xs text-gray-600">
        Create your password below to activate your AgriBid WorkSphere account.
      </p>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div>
        <label
          htmlFor="invite-new-password"
          className="mb-1.5 block text-xs font-medium text-gray-700"
        >
          Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="invite-new-password"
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
          htmlFor="invite-confirm-password"
          className="mb-1.5 block text-xs font-medium text-gray-700"
        >
          Confirm Password <span className="text-red-500">*</span>
        </label>
        <PasswordInput
          id="invite-confirm-password"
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
        Activate Account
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
