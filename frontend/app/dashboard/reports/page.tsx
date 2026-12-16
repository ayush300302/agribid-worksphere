"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Filter,
  FolderKanban,
  Loader2,
  Rocket,
  Ticket,
  Users,
} from "lucide-react";

import { useProjects } from "@/components/hooks/use-projects";
import {
  useExportReportsCsv,
  useReportsOverview,
} from "@/components/hooks/use-reports";
import type { CountBucket, ReportFilterParams } from "@/lib/api/reports";

function BreakdownCard({
  title,
  buckets,
  total,
}: {
  title: string;
  buckets: CountBucket[];
  total: number;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-bold text-gray-900">{title}</h3>
      {buckets.length === 0 ? (
        <p className="mt-4 text-xs text-gray-400">No data for current filters.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {buckets.map((bucket) => {
            const pct = total > 0 ? Math.round((bucket.count / total) * 100) : 0;
            return (
              <div key={bucket.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-gray-700">
                    {bucket.label}
                  </span>
                  <span className="font-semibold text-gray-900">
                    {bucket.count}{" "}
                    <span className="font-normal text-gray-400">({pct}%)</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-[#14532D] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const [projectId, setProjectId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const { data: projects = [] } = useProjects();

  const filterParams = useMemo<ReportFilterParams>(() => {
    const params: ReportFilterParams = {};
    if (projectId) params.project_id = Number(projectId);
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    return params;
  }, [projectId, startDate, endDate]);

  const { data, isLoading, isError } = useReportsOverview(filterParams);
  const exportCsv = useExportReportsCsv();

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 size={20} className="text-[#14532D]" />
            <h1 className="text-lg font-bold text-gray-900">
              Reports & Analytics
            </h1>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Track sprint velocity, ticket distributions, and team workload.
          </p>
        </div>

        <button
          type="button"
          disabled={exportCsv.isPending}
          onClick={() => exportCsv.mutate(filterParams)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-50"
        >
          {exportCsv.isPending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Download size={15} />
          )}
          Export CSV
        </button>
      </div>

      {/* Filters */}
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
            onChange={(e) => setProjectId(e.target.value)}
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
            onChange={(e) => setStartDate(e.target.value)}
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
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-800 outline-none focus:border-[#14532D]"
          />
        </div>

        {(projectId || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setProjectId("");
              setStartDate("");
              setEndDate("");
            }}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
          >
            Reset
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-20 text-sm text-gray-500">
          <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
          Loading analytics...
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Failed to load reports data. Please try again.
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">
                  Total Tickets
                </span>
                <Ticket size={16} className="text-[#14532D]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {data.summary.total_tickets}
              </p>
              <p className="mt-1 text-[11px] text-gray-400">
                {data.summary.open_tickets} open
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">
                  Completed
                </span>
                <CheckCircle2 size={16} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {data.summary.completed_tickets}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600">
                {data.summary.completion_rate}% completion rate
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">
                  Overdue
                </span>
                <AlertTriangle size={16} className="text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {data.summary.overdue_tickets}
              </p>
              <p className="mt-1 text-[11px] text-gray-400">
                Past due &amp; not done
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">
                  Active Sprints Tracked
                </span>
                <Rocket size={16} className="text-[#14532D]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {data.sprint_velocity.length}
              </p>
              <p className="mt-1 text-[11px] text-gray-400">
                Recent sprint velocity
              </p>
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid gap-4 lg:grid-cols-3">
            <BreakdownCard
              title="Tickets by Status"
              buckets={data.by_status}
              total={data.summary.total_tickets}
            />
            <BreakdownCard
              title="Tickets by Priority"
              buckets={data.by_priority}
              total={data.summary.total_tickets}
            />
            <BreakdownCard
              title="Tickets by Type"
              buckets={data.by_type}
              total={data.summary.total_tickets}
            />
          </div>

          {/* Sprint Velocity & Assignee Workload */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Sprint Velocity */}
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <Rocket size={16} className="text-[#14532D]" />
                <h3 className="text-sm font-bold text-gray-900">
                  Sprint Velocity
                </h3>
              </div>

              {data.sprint_velocity.length === 0 ? (
                <p className="mt-4 text-xs text-gray-400">
                  No sprints available for the selected filters.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-[11px] uppercase text-gray-400">
                        <th className="pb-2 font-semibold">Sprint</th>
                        <th className="pb-2 font-semibold">Status</th>
                        <th className="pb-2 font-semibold">Tickets</th>
                        <th className="pb-2 font-semibold">Effort</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {data.sprint_velocity.map((sp) => (
                        <tr key={sp.sprint_id}>
                          <td className="py-2.5 font-medium text-gray-800">
                            {sp.sprint_name}{" "}
                            <span className="font-mono text-[10px] text-gray-400">
                              ({sp.project_key})
                            </span>
                          </td>
                          <td className="py-2.5">
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-700">
                              {sp.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-gray-700">
                            {sp.completed_tickets}/{sp.total_tickets}
                          </td>
                          <td className="py-2.5 text-gray-700">
                            {sp.completed_effort}/{sp.total_effort} pts
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Assignee Workload */}
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-[#14532D]" />
                <h3 className="text-sm font-bold text-gray-900">
                  Team Workload
                </h3>
              </div>

              {data.assignee_workload.length === 0 ? (
                <p className="mt-4 text-xs text-gray-400">
                  No assigned tickets match the current filters.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-[11px] uppercase text-gray-400">
                        <th className="pb-2 font-semibold">Member</th>
                        <th className="pb-2 font-semibold">Open</th>
                        <th className="pb-2 font-semibold">Active</th>
                        <th className="pb-2 font-semibold">Done</th>
                        <th className="pb-2 font-semibold">Overdue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {data.assignee_workload.map((member) => (
                        <tr key={member.user_id}>
                          <td className="py-2.5">
                            <p className="font-medium text-gray-800">
                              {member.full_name}
                            </p>
                            <p className="text-[10px] text-gray-400">
                              {member.role_name}
                            </p>
                          </td>
                          <td className="py-2.5 text-gray-700">
                            {member.open_tickets}
                          </td>
                          <td className="py-2.5 text-gray-700">
                            {member.in_progress_tickets}
                          </td>
                          <td className="py-2.5 font-medium text-emerald-700">
                            {member.completed_tickets}
                          </td>
                          <td className="py-2.5 font-medium text-amber-700">
                            {member.overdue_tickets}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Project Progress */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <FolderKanban size={16} className="text-[#14532D]" />
              <h3 className="text-sm font-bold text-gray-900">
                Project Progress
              </h3>
            </div>

            {data.project_progress.length === 0 ? (
              <p className="mt-4 text-xs text-gray-400">
                No project ticket data available.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.project_progress.map((proj) => (
                  <div
                    key={proj.project_id}
                    className="rounded-lg border border-gray-100 bg-gray-50/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#14532D]">
                        {proj.project_key}
                      </span>
                      <span className="text-xs font-semibold text-gray-700">
                        {proj.completion_rate}%
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-gray-900">
                      {proj.project_name}
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full rounded-full bg-[#14532D]"
                        style={{ width: `${proj.completion_rate}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-gray-500">
                      {proj.completed_tickets}/{proj.total_tickets} done
                      {proj.overdue_tickets > 0
                        ? ` • ${proj.overdue_tickets} overdue`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
