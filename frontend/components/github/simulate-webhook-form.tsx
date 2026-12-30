"use client";

import { Loader2 } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { SimulateWebhookFormValues } from "@/schemas/github.schema";

interface SimulateWebhookFormProps {
  register: UseFormRegister<SimulateWebhookFormValues>;
  errors: FieldErrors<SimulateWebhookFormValues>;
  isPending: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function SimulateWebhookForm({
  register,
  errors,
  isPending,
  isValid,
  onSubmit,
}: SimulateWebhookFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-3 rounded-xl border border-green-200 bg-green-50/40 p-4 sm:grid-cols-4"
    >
      <div>
        <select
          {...register("event_type")}
          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800"
        >
          <option value="push">Push Commit</option>
          <option value="pull_request">Pull Request</option>
        </select>
      </div>

      <div>
        <input
          type="text"
          {...register("branch")}
          placeholder="Branch * (e.g. feat/sprint-4)"
          className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-800 outline-none ${
            errors.branch
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.branch && (
          <p className="mt-1 text-[11px] text-red-600">
            {errors.branch.message}
          </p>
        )}
      </div>

      <div>
        <input
          type="text"
          {...register("title")}
          placeholder="Message * (e.g. AGB-12 fix calendar)"
          className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-800 outline-none ${
            errors.title
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.title && (
          <p className="mt-1 text-[11px] text-red-600">
            {errors.title.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending || !isValid}
        className="inline-flex h-fit items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending && <Loader2 size={14} className="animate-spin" />}
        Send Event
      </button>
    </form>
  );
}
