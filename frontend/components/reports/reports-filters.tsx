"use client";

import { Filter } from "lucide-react";
import type { Project } from "@/lib/api/projects";

interface ReportsFiltersProps {
  projects: Project[];
  projectId: string;
  startDate: string;
  endDate: string;
  onProjectChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onReset: () => void;
}

export function ReportsFilters({
  projects,
  projectId,
  startDate,
  endDate,
  onProjectChange,
  onStartDateChange,
  onEndDateChange,
  onReset,
}: ReportsFiltersProps) {
  const hasFilters = Boolean(projectId || startDate || endDate);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
        <Filter size={14} />
        <span>Filters:</span>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-gray-500">
          Project
        </label>
        <select
          value={projectId}
          onChange={(e) => onProjectChange(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#14532D]"
        >
          <option value="">All Accessible Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-gray-500">
          From Date
        </label>
        <input
          type="date"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#14532D]"
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-gray-500">
          To Date
        </label>
        <input
          type="date"
          min={startDate || undefined}
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#14532D]"
        />
      </div>

      {hasFilters && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          Reset
        </button>
      )}
    </div>
  );
}
