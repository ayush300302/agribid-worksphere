"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CircleAlert,
  ListTodo,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProjects } from "@/components/hooks/use-projects";
import {
  useAddTicketsToSprint,
  useSprints,
} from "@/components/hooks/use-sprints";
import { useTickets } from "@/components/hooks/use-tickets";
import {
  TICKET_PRIORITIES,
  extractApiErrorMessage,
  formatShortDate,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTypeBadgeClasses,
} from "@/components/tickets/ticket-badges";
import type { TicketPriority } from "@/lib/api/tickets";

export default function BacklogPage() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" ||
    currentUser?.role === "Project Manager";

  const [projectFilter, setProjectFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "">("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [onlySprintReady, setOnlySprintReady] = useState(false);

  const [selectedSprintByTicket, setSelectedSprintByTicket] = useState<
    Record<number, string>
  >({});
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  const { data: projects = [] } = useProjects();
  const { data: sprints = [] } = useSprints(
    projectFilter ? { project_id: Number(projectFilter) } : {},
  );
  const addTicketsToSprint = useAddTicketsToSprint();

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      backlog_only: true,
      sort_by: "priority" as const,
      sort_order: "desc" as const,
      page_size: 100,
    };
    if (projectFilter) params.project_id = Number(projectFilter);
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (priorityFilter) params.priority = [priorityFilter];
    if (onlyUnassigned) params.unassigned = true;
    if (onlySprintReady) params.status = ["Backlog", "To Do"];
    return params;
  }, [
    projectFilter,
    searchQuery,
    priorityFilter,
    onlyUnassigned,
    onlySprintReady,
  ]);

  const { data: ticketData, isLoading } = useTickets(queryParams);
  const backlogTickets = ticketData?.items ?? [];

  const openSprintsByProject = useMemo(() => {
    const map = new Map<number, typeof sprints>();
    sprints
      .filter((s) => s.status !== "Completed")
      .forEach((s) => {
        const list = map.get(s.project_id) ?? [];
        list.push(s);
        map.set(s.project_id, list);
      });
    return map;
  }, [sprints]);

  async function handleAssignToSprint(ticketId: number, ticketKey: string) {
    const chosen = selectedSprintByTicket[ticketId];
    if (!chosen) return;
    setBannerError("");
    setBannerSuccess("");
    try {
      await addTicketsToSprint.mutateAsync({
        sprintId: Number(chosen),
        ticketIds: [ticketId],
      });
      setBannerSuccess(`Moved ${ticketKey} out of Backlog into selected sprint.`);
    } catch (err) {
      setBannerError(
        extractApiErrorMessage(err, "Failed to move ticket to sprint."),
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Product Backlog
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Prioritized unscheduled work, unassigned tickets, and sprint-ready items waiting to be scheduled.
          </p>
        </div>

        <Link
          href="/dashboard/sprints"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
        >
          Manage Sprints
        </Link>
      </div>

      {/* Filters */}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search backlog..."
              className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#14532D]"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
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
              setPriorityFilter(e.target.value as TicketPriority | "")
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
            onClick={() => setOnlyUnassigned((p) => !p)}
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
            onClick={() => setOnlySprintReady((p) => !p)}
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

      {bannerSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{bannerSuccess}</span>
          </div>
          <button type="button" onClick={() => setBannerSuccess("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <CircleAlert size={16} />
            <span>{bannerError}</span>
          </div>
          <button type="button" onClick={() => setBannerError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-gray-500">
            <Loader2 size={24} className="animate-spin text-[#14532D]" />
            <span className="ml-2 text-sm">Loading backlog...</span>
          </div>
        ) : backlogTickets.length === 0 ? (
          <div className="py-16 text-center">
            <ListTodo size={28} className="mx-auto text-gray-300" />
            <p className="mt-2 text-sm font-medium text-gray-700">
              Backlog is clear!
            </p>
            <p className="mt-1 text-xs text-gray-500">
              All tickets matching your filters are already scheduled in sprints.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {backlogTickets.map((ticket) => {
              const projectSprints =
                openSprintsByProject.get(ticket.project_id) ?? [];
              const selectedSprint = selectedSprintByTicket[ticket.id] ?? "";

              return (
                <div
                  key={ticket.id}
                  className="flex flex-col justify-between gap-3 p-4 hover:bg-gray-50/70 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/dashboard/tickets/${ticket.id}`}
                        className="font-mono text-xs font-bold text-[#14532D] hover:underline"
                      >
                        {ticket.ticket_key}
                      </Link>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-medium ${getTypeBadgeClasses(
                          ticket.ticket_type,
                        )}`}
                      >
                        {ticket.ticket_type}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getPriorityBadgeClasses(
                          ticket.priority,
                        )}`}
                      >
                        {ticket.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClasses(
                          ticket.status,
                        )}`}
                      >
                        {ticket.status}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/tickets/${ticket.id}`}
                      className="block truncate text-sm font-semibold text-gray-900 hover:text-[#14532D]"
                    >
                      {ticket.title}
                    </Link>
                    <p className="text-xs text-gray-500">
                      Assignee: {ticket.assignee_name || "Unassigned"} · Due:{" "}
                      {formatShortDate(ticket.due_date)}
                    </p>
                  </div>

                  {isAdminOrPM && (
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        value={selectedSprint}
                        onChange={(e) =>
                          setSelectedSprintByTicket((prev) => ({
                            ...prev,
                            [ticket.id]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#14532D]"
                      >
                        <option value="">
                          {projectSprints.length === 0
                            ? "No open sprint in project"
                            : "Select sprint..."}
                        </option>
                        {projectSprints.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.status})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={!selectedSprint || addTicketsToSprint.isPending}
                        onClick={() =>
                          handleAssignToSprint(ticket.id, ticket.ticket_key)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus size={13} />
                        Add to Sprint
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
