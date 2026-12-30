"use client";

import { Search } from "lucide-react";
import { TICKET_PRIORITIES } from "@/components/tickets/ticket-badges";
import type { Project } from "@/lib/api/projects";
import type { TicketPriority } from "@/types/backlog.types";

interface BacklogFiltersProps {
  projects: Project[];
  searchQuery: string;
  projectFilter: string;
  priorityFilter: TicketPriority | "";
  onlyUnassigned: boolean;
  onlySprintReady: boolean;
  onSearchChange: (value: string) => void;
  onProjectChange: (value: string) => void;
  onPriorityChange: (value: TicketPriority | "") => void;
  onToggleUnassigned: () => void;
  onToggleSprintReady: () => void;
}

export function BacklogFilters({
  projects,
  searchQuery,
  projectFilter,
  priorityFilter,
  onlyUnassigned,
  onlySprintReady,
  onSearchChange,
  onProjectChange,
  onPriorityChange,
  onToggleUnassigned,
  onToggleSprintReady,
}: BacklogFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-64">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search backlog..."
            className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#14532D]"
          />
        </div>

        <select
          value={projectFilter}
          onChange={(e) => onProjectChange(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) =>
            onPriorityChange(e.target.value as TicketPriority | "")
          }
          className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
        >
          <option value="">All Priorities</option>
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleUnassigned}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${
            onlyUnassigned
              ? "border-[#14532D] bg-[#14532D] text-white"
              : "border-gray-200 bg-gray-50 text-gray-700"
          }`}
        >
          Unassigned
        </button>
        <button
          type="button"
          onClick={onToggleSprintReady}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${
            onlySprintReady
              ? "border-[#14532D] bg-[#14532D] text-white"
              : "border-gray-200 bg-gray-50 text-gray-700"
          }`}
        >
          Sprint-Ready (Backlog / To Do)
        </button>
      </div>
    </div>
  );
}
