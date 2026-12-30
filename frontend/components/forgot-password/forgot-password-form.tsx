"use client";

import Link from "next/link";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { ForgotPasswordFormValues } from "@/schemas/forgot-password.schema";

interface ForgotPasswordFormProps {
  register: UseFormRegister<ForgotPasswordFormValues>;
  errors: FieldErrors<ForgotPasswordFormValues>;
  isSubmitting: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function ForgotPasswordForm({
  register,
  errors,
  isSubmitting,
  isValid,
  onSubmit,
}: ForgotPasswordFormProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      <p className="text-xs text-gray-600">
        Enter your workspace email and we will send you a 15-minute password
        reset link.
      </p>

      <div>
        <label
          htmlFor="forgot-password-email"
          className="mb-1.5 block text-xs font-medium text-gray-700"
        >
          Email Address <span className="text-red-500">*</span>
        </label>
        <div
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition ${
            errors.email
              ? "border-red-400 focus-within:border-red-500"
              : "border-gray-200 focus-within:border-[#14532D]"
          }`}
        >
          <Mail size={15} className="text-gray-400" />
          <input
            id="forgot-password-email"
            type="email"
            {...register("email")}
            placeholder="you@agribid.com"
            className="w-full bg-transparent text-sm text-gray-800 outline-none"
          />
        </div>
        {errors.email && (
          <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting || !isValid}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting && <Loader2 size={15} className="animate-spin" />}
        Send Reset Link
      </button>

      <div className="pt-2 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-[#14532D]"
        >
          <ArrowLeft size={13} />
          Back to Sign In
        </Link>
      </div>
    </form>
  );
}
