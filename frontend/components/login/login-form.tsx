"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { PasswordInput } from "@/components/ui/password-input";
import type { LoginFormValues } from "@/schemas/login.schema";

interface LoginFormProps {
  register: UseFormRegister<LoginFormValues>;
  errors: FieldErrors<LoginFormValues>;
  message: string;
  isPending: boolean;
  isValid: boolean;
  onForgotPassword: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function LoginForm({
  register,
  errors,
  message,
  isPending,
  isValid,
  onForgotPassword,
  onSubmit,
}: LoginFormProps) {
  const baseInputClasses =
    "block w-full rounded-lg border bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 opacity-100 outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-gray-100";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-gray-700"
        >
          Email address <span className="text-red-500">*</span>
        </label>

        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={isPending}
          {...register("email")}
          className={`${baseInputClasses} ${
            errors.email
              ? "border-red-400 focus:border-red-500 focus:ring-red-100"
              : "border-gray-300 focus:border-green-600 focus:ring-green-100"
          }`}
        />

        {errors.email && (
          <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-gray-700"
        >
          Password <span className="text-red-500">*</span>
        </label>

        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={isPending}
          {...register("password")}
          className={`${baseInputClasses} ${
            errors.password
              ? "border-red-400 focus:border-red-500 focus:ring-red-100"
              : "border-gray-300 focus:border-green-600 focus:ring-green-100"
          }`}
        />

        {errors.password && (
          <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
        )}
      </div>

      <div className="-mt-2 flex justify-end">
        <button
          type="button"
          onClick={onForgotPassword}
          disabled={isPending}
          className="text-sm font-medium text-green-700 hover:text-green-800 hover:underline disabled:opacity-50"
        >
          Forgot password?
        </button>
      </div>

      <button
        type="submit"
        disabled={isPending || !isValid}
        className="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Signing in..." : "Sign in"}
      </button>

      {message && (
        <p role="alert" className="text-center text-sm text-red-600">
          {message}
        </p>
      )}
    </form>
  );
}
