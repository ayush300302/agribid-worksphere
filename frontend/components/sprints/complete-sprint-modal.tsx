"use client";

import type { FormEvent } from "react";
import { Loader2 } from "lucide-react";
import type { Sprint } from "@/types/sprints.types";

interface CompleteSprintModalProps {
  sprint: Sprint;
  candidateSprints: Sprint[];
  incompleteAction: "move_to_backlog" | "move_to_sprint";
  targetSprintId: string;
  isPending: boolean;
  onActionChange: (action: "move_to_backlog" | "move_to_sprint") => void;
  onTargetSprintChange: (sprintId: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function CompleteSprintModal({
  sprint,
  candidateSprints,
  incompleteAction,
  targetSprintId,
  isPending,
  onActionChange,
  onTargetSprintChange,
  onClose,
  onSubmit,
}: CompleteSprintModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-gray-900">
          Complete Sprint: {sprint.name}
        </h3>
        <p className="mt-1 text-xs text-gray-600">
          {sprint.completed_tickets} completed · {sprint.pending_tickets}{" "}
          incomplete ticket(s). Choose what happens to incomplete work:
        </p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 p-3 text-xs">
            <input
              type="radio"
              name="incompleteAction"
              checked={incompleteAction === "move_to_backlog"}
              onChange={() => onActionChange("move_to_backlog")}
              className="accent-[#14532D]"
            />
            <span className="font-medium text-gray-800">
              Move incomplete tickets back to Backlog
            </span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 p-3 text-xs">
            <input
              type="radio"
              name="incompleteAction"
              checked={incompleteAction === "move_to_sprint"}
              disabled={candidateSprints.length === 0}
              onChange={() => onActionChange("move_to_sprint")}
              className="accent-[#14532D]"
            />
            <span className="font-medium text-gray-800">
              Move incomplete tickets to next Planning sprint
            </span>
          </label>

          {incompleteAction === "move_to_sprint" && (
            <select
              value={targetSprintId}
              onChange={(e) => onTargetSprintChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#14532D]"
              required
            >
              <option value="">Select target sprint</option>
              {candidateSprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
            >
              {isPending && <Loader2 size={13} className="animate-spin" />}
              Complete Sprint
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
