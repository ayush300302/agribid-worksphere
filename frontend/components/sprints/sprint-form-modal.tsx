"use client";

import { Loader2, X } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { Project } from "@/lib/api/projects";
import type { SprintFormValues } from "@/schemas/sprints.schema";
import type { Sprint } from "@/types/sprints.types";

interface SprintFormModalProps {
  editingSprint: Sprint | null;
  projects: Project[];
  register: UseFormRegister<SprintFormValues>;
  errors: FieldErrors<SprintFormValues>;
  startDateValue: string;
  formError: string;
  isPending: boolean;
  isValid: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function SprintFormModal({
  editingSprint,
  projects,
  register,
  errors,
  startDateValue,
  formError,
  isPending,
  isValid,
  onClose,
  onSubmit,
}: SprintFormModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-base font-bold text-gray-900">
            {editingSprint ? "Edit Sprint" : "Create Sprint"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          {!editingSprint && (
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Project <span className="text-red-500">*</span>
              </label>
              <select
                {...register("project_id")}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Sprint Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register("name")}
              placeholder="e.g. Sprint 3 — Core Views"
              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
                errors.name
                  ? "border-red-400 focus:border-red-500"
                  : "border-gray-200 focus:border-[#14532D]"
              }`}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Sprint Goal
            </label>
            <textarea
              rows={2}
              {...register("goal")}
              placeholder="What should this sprint achieve?"
              className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Start Date
              </label>
              <input
                type="date"
                min={new Date().toLocaleDateString("en-CA")}
                {...register("start_date")}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                End Date
              </label>
              <input
                type="date"
                min={startDateValue || new Date().toLocaleDateString("en-CA")}
                {...register("end_date")}
                className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
                  errors.end_date
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-200 focus:border-[#14532D]"
                }`}
              />
              {errors.end_date && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.end_date.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !isValid}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending && <Loader2 size={13} className="animate-spin" />}
              {editingSprint ? "Save Changes" : "Create Sprint"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
