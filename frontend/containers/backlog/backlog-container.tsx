"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

import { BacklogFilters } from "@/components/backlog/backlog-filters";
import { BacklogList } from "@/components/backlog/backlog-list";
import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProjects } from "@/components/hooks/use-projects";
import {
  useAddTicketsToSprint,
  useSprints,
} from "@/components/hooks/use-sprints";
import { useTickets } from "@/components/hooks/use-tickets";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import type { Sprint, TicketPriority } from "@/types/backlog.types";

export function BacklogContainer() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" || currentUser?.role === "Project Manager";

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
    const map = new Map<number, Sprint[]>();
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
      setBannerSuccess(
        `Moved ${ticketKey} out of Backlog into selected sprint.`,
      );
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
            Prioritized unscheduled work, unassigned tickets, and sprint-ready
            items waiting to be scheduled.
          </p>
        </div>

        <Link
          href="/dashboard/sprints"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
        >
          Manage Sprints
        </Link>
      </div>

      <BacklogFilters
        projects={projects}
        searchQuery={searchQuery}
        projectFilter={projectFilter}
        priorityFilter={priorityFilter}
        onlyUnassigned={onlyUnassigned}
        onlySprintReady={onlySprintReady}
        onSearchChange={setSearchQuery}
        onProjectChange={setProjectFilter}
        onPriorityChange={setPriorityFilter}
        onToggleUnassigned={() => setOnlyUnassigned((p) => !p)}
        onToggleSprintReady={() => setOnlySprintReady((p) => !p)}
      />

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

      <BacklogList
        tickets={backlogTickets}
        isLoading={isLoading}
        isAdminOrPM={isAdminOrPM}
        isAssigning={addTicketsToSprint.isPending}
        openSprintsByProject={openSprintsByProject}
        selectedSprintByTicket={selectedSprintByTicket}
        onSelectSprint={(ticketId, sprintId) =>
          setSelectedSprintByTicket((prev) => ({
            ...prev,
            [ticketId]: sprintId,
          }))
        }
        onAssignToSprint={handleAssignToSprint}
      />
    </div>
  );
}
