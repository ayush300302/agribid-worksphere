"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock,
  FolderKanban,
  Loader2,
  Ticket as TicketIcon,
  Users,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { useDashboardSummary } from "@/components/hooks/use-dashboard";
import {
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
} from "@/components/tickets/ticket-badges";
import type { TicketPriority, TicketStatus } from "@/lib/api/tickets";

function formatActivityTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface KpiCardSpec {
  label: string;
  value: string | number;
  subtext: string;
  tone?: "green" | "blue" | "red" | "amber" | "slate";
}

function getToneClasses(tone: KpiCardSpec["tone"]): string {
  switch (tone) {
    case "green":
      return "text-green-700 bg-green-50";
    case "blue":
      return "text-blue-700 bg-blue-50";
    case "red":
      return "text-red-700 bg-red-50";
    case "amber":
      return "text-amber-700 bg-amber-50";
    default:
      return "text-gray-700 bg-gray-100";
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: summary, isLoading, isError, error } = useDashboardSummary();

  const role = summary?.role || user?.role || "";
  const metrics = summary?.metrics ?? {};

  const kpiCards: KpiCardSpec[] = (() => {
    if (role === "Admin") {
      return [
        {
          label: "Workspace Users",
          value: metrics.active_users ?? 0,
          subtext: `${metrics.total_users ?? 0} total registered`,
          tone: "blue",
        },
        {
          label: "Active Teams",
          value: metrics.total_teams ?? 0,
          subtext: "Non-archived teams",
          tone: "slate",
        },
        {
          label: "Projects",
          value: metrics.active_projects ?? 0,
          subtext: `${metrics.total_projects ?? 0} total · ${metrics.completed_projects ?? 0} completed`,
          tone: "green",
        },
        {
          label: "Total Tickets",
          value: metrics.total_tickets ?? 0,
          subtext: `${metrics.pending_tickets ?? 0} pending · ${metrics.completed_tickets ?? 0} done`,
          tone: "amber",
        },
        {
          label: "Overdue Tickets",
          value: metrics.overdue_tickets ?? 0,
          subtext: "Needs immediate attention",
          tone: "red",
        },
      ];
    }

    if (role === "Project Manager") {
      return [
        {
          label: "Assigned Projects",
          value: metrics.assigned_projects ?? 0,
          subtext: `${metrics.completion_percentage ?? 0}% overall completion`,
          tone: "green",
        },
        {
          label: "Total Tickets",
          value: metrics.total_tickets ?? 0,
          subtext: `${metrics.open_tickets ?? 0} open`,
          tone: "slate",
        },
        {
          label: "In Progress",
          value: metrics.in_progress_tickets ?? 0,
          subtext: "Currently in active dev",
          tone: "blue",
        },
        {
          label: "Completed",
          value: metrics.completed_tickets ?? 0,
          subtext: "Verified Done",
          tone: "green",
        },
        {
          label: "Overdue Tickets",
          value: metrics.overdue_tickets ?? 0,
          subtext: "Past due date",
          tone: "red",
        },
      ];
    }

    if (role === "Developer") {
      return [
        {
          label: "My Assigned",
          value: metrics.my_assigned_tickets ?? 0,
          subtext: `${metrics.my_pending_tickets ?? 0} open tasks`,
          tone: "blue",
        },
        {
          label: "In Progress",
          value: metrics.in_progress_tickets ?? 0,
          subtext: "Active development",
          tone: "amber",
        },
        {
          label: "Awaiting Review",
          value: metrics.tickets_awaiting_review ?? 0,
          subtext: "In Review stage",
          tone: "slate",
        },
        {
          label: "Completed",
          value: metrics.completed_tickets ?? 0,
          subtext: "Delivered tasks",
          tone: "green",
        },
        {
          label: "Overdue Tasks",
          value: metrics.overdue_tasks ?? 0,
          subtext: `${metrics.upcoming_deadlines_count ?? 0} upcoming (7d)`,
          tone: "red",
        },
      ];
    }

    // Tester / QA
    return [
      {
        label: "Assigned QA Tickets",
        value: metrics.assigned_testing_tickets ?? 0,
        subtext: `${metrics.pending_testing ?? 0} pending`,
        tone: "blue",
      },
      {
        label: "Testing Queue",
        value: metrics.testing_queue ?? 0,
        subtext: "Ready for verification",
        tone: "amber",
      },
      {
        label: "Passed (Done)",
        value: metrics.passed_tickets ?? 0,
        subtext: `${metrics.reopened_tickets ?? 0} reopened`,
        tone: "green",
      },
      {
        label: "Bugs Reported",
        value: metrics.bugs_reported ?? 0,
        subtext: "Logged across projects",
        tone: "red",
      },
      {
        label: "Testing Deadlines",
        value: metrics.upcoming_deadlines_count ?? 0,
        subtext: "Due soon or overdue",
        tone: "slate",
      },
    ];
  })();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-2xl bg-[#14532D]/15" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white"
            />
          ))}
        </div>
        <div className="flex items-center justify-center py-8 text-sm text-gray-500">
          <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
          Loading your {user?.role || "workspace"} dashboard...
        </div>
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <CircleAlert size={30} className="mx-auto text-red-500" />
        <h2 className="mt-3 text-base font-bold text-gray-900">
          Unable to load dashboard summary
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          {extractApiErrorMessage(error)}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <section className="rounded-2xl bg-[#14532D] px-6 py-6 text-white shadow-sm sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A3E635]">
              {summary.role} Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              Welcome back, {user?.full_name || "Member"}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/dashboard/tickets"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A3E635] px-4 py-2 text-xs font-bold text-[#14532D] hover:bg-lime-300"
            >
              <TicketIcon size={15} />
              Tickets &amp; Board
            </Link>
            <Link
              href="/dashboard/sprints"
              className="inline-flex items-center gap-1.5 rounded-lg border border-green-300/40 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              Sprints
            </Link>
          </div>
        </div>
      </section>

      {/* Role-Specific KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
          >
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getToneClasses(
                card.tone,
              )}`}
            >
              {card.label}
            </span>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-gray-500">{card.subtext}</p>
          </div>
        ))}
      </section>

      {/* Main Grid: Work Queue + Upcoming Deadlines */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Work Queue */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                {role === "Tester"
                  ? "Testing Queue"
                  : role === "Developer"
                    ? "My Active Work Queue"
                    : "Attention Needed Queue"}
              </h2>
            </div>
            <Link
              href="/dashboard/my-work"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              View all <ArrowUpRight size={13} />
            </Link>
          </div>

          {summary.work_queue.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">
              No pending items in your queue.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-gray-100">
              {summary.work_queue.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/tickets/${item.id}`}
                  className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-gray-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        {item.ticket_key}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getPriorityBadgeClasses(
                          item.priority as TicketPriority,
                        )}`}
                      >
                        {item.priority}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-medium text-gray-900">
                      {item.title}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getStatusBadgeClasses(
                      item.status as TicketStatus,
                    )}`}
                  >
                    {item.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Deadlines */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays size={17} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                Upcoming Deadlines &amp; Overdue
              </h2>
            </div>
            <Link
              href="/dashboard/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              Calendar <ArrowUpRight size={13} />
            </Link>
          </div>

          {summary.upcoming_deadlines.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">
              No deadlines in the next 7 days.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-gray-100">
              {summary.upcoming_deadlines.slice(0, 6).map((item) => {
                const todayIso = new Date().toISOString().slice(0, 10);
                const isOverdue = Boolean(
                  item.due_date && item.due_date < todayIso,
                );
                return (
                  <Link
                    key={item.id}
                    href={`/dashboard/tickets/${item.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-gray-50/70"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        {item.ticket_key}
                      </span>
                      <p className="mt-0.5 truncate text-sm font-medium text-gray-900">
                        {item.title}
                      </p>
                    </div>
                    <div
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        isOverdue
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isOverdue ? (
                        <AlertTriangle size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {formatShortDate(item.due_date)}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Projects Progress & Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Projects Summary */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban size={17} className="text-[#14532D]" />
              <h2 className="text-sm font-bold text-gray-900">
                Project Progress
              </h2>
            </div>
            <Link
              href="/dashboard/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              All Projects <ArrowUpRight size={13} />
            </Link>
          </div>

          {summary.projects.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">
              No active projects assigned.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {summary.projects.slice(0, 5).map((p) => (
                <Link
                  key={p.id}
                  href={`/dashboard/projects/${p.id}`}
                  className="block rounded-lg border border-gray-100 p-3 hover:border-[#14532D]/40 hover:bg-green-50/30"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#14532D]">
                        {p.key}
                      </span>
                      <span className="font-semibold text-gray-900">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-bold text-[#14532D]">
                      {p.completion_percentage.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-[#14532D]"
                      style={{ width: `${Math.min(100, p.completion_percentage)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">
                    {p.completed_tickets}/{p.total_tickets} completed
                    {p.overdue_tickets > 0 && (
                      <span className="ml-2 font-semibold text-red-600">
                        · {p.overdue_tickets} overdue
                      </span>
                    )}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Activity size={17} className="text-[#14532D]" />
            <h2 className="text-sm font-bold text-gray-900">
              Recent Activity
            </h2>
          </div>

          {summary.recent_activities.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">
              No recent activity yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {summary.recent_activities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/tickets/${act.ticket_id}`}
                        className="font-mono text-xs font-semibold text-[#14532D] hover:underline"
                      >
                        {act.ticket_key}
                      </Link>
                      <span className="text-xs font-medium text-gray-700">
                        {act.user_name || "System"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-600">
                      {act.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-gray-400">
                    {formatActivityTime(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Admin / PM Team Distribution & Workload */}
      {(summary.team_distribution.length > 0 ||
        summary.team_workload.length > 0) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {summary.team_distribution.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-[#14532D]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Team Project Distribution
                </h2>
              </div>
              <div className="mt-4 space-y-2.5">
                {summary.team_distribution.map((td) => (
                  <div
                    key={td.team_id}
                    className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-gray-900">
                      {td.team_name}
                    </span>
                    <span className="text-gray-600">
                      {td.project_count} projects · {td.active_ticket_count} open tickets
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {summary.team_workload.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-[#14532D]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Team Workload
                </h2>
              </div>
              <div className="mt-4 space-y-2.5">
                {summary.team_workload.map((w) => (
                  <div
                    key={w.user_id}
                    className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">
                        {w.user_name}
                      </p>
                      <p className="text-[11px] text-gray-500">{w.role}</p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-blue-700 font-medium">
                        {w.in_progress_count} active
                      </span>
                      <span className="text-green-700 font-medium">
                        {w.completed_count} done
                      </span>
                      <span className="rounded bg-gray-100 px-2 py-0.5 font-semibold text-gray-700">
                        {w.assigned_count} total
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
