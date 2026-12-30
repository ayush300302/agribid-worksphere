"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { GitBranch, Plus, Search } from "lucide-react";
import { useForm } from "react-hook-form";

import { GitHubActivityFeed } from "@/components/github/github-activity-feed";
import { SimulateWebhookForm } from "@/components/github/simulate-webhook-form";
import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useGitHubActivity,
  useSimulateGitHubEvent,
} from "@/components/hooks/use-github";
import { useProjects } from "@/components/hooks/use-projects";
import {
  simulateWebhookSchema,
  type SimulateWebhookFormValues,
} from "@/schemas/github.schema";
import type { GitHubFilterParams } from "@/types/github.types";

export function GitHubContainer() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" || currentUser?.role === "Project Manager";

  const [projectId, setProjectId] = useState("");
  const [eventType, setEventType] = useState("");
  const [search, setSearch] = useState("");
  const [showSimulate, setShowSimulate] = useState(false);

  const { data: projects = [] } = useProjects();

  const queryParams = useMemo<GitHubFilterParams>(() => {
    const p: GitHubFilterParams = {};
    if (projectId) p.project_id = Number(projectId);
    if (eventType) p.event_type = eventType;
    if (search.trim()) p.search = search.trim();
    return p;
  }, [projectId, eventType, search]);

  const { data, isLoading, isError } = useGitHubActivity(queryParams);
  const simulate = useSimulateGitHubEvent();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid },
  } = useForm<SimulateWebhookFormValues>({
    resolver: zodResolver(simulateWebhookSchema),
    mode: "onChange",
    defaultValues: {
      event_type: "push",
      branch: "feat/sprint-4",
      title: "",
    },
  });

  const onSimulateSubmit = handleSubmit((values) => {
    simulate.mutate(
      {
        event_type: values.event_type,
        branch: values.branch.trim() || "main",
        title: values.title.trim(),
        pr_number: values.event_type === "pull_request" ? 42 : undefined,
        status: values.event_type === "pull_request" ? "opened" : "pushed",
      },
      {
        onSuccess: () => {
          reset({
            event_type: values.event_type,
            branch: values.branch,
            title: "",
          });
          setShowSimulate(false);
        },
      },
    );
  });

  const items = data?.items ?? [];
  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch size={20} className="text-[#14532D]" />
            <h1 className="text-lg font-bold text-gray-900">GitHub Activity</h1>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Commits and pull requests synced via{" "}
            <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px]">
              POST /api/v1/webhooks/github
            </code>
            . Include a ticket key (e.g.{" "}
            <span className="font-mono">AGB-12</span>) to auto-link.
          </p>
        </div>

        {isAdminOrPM && (
          <button
            type="button"
            onClick={() => setShowSimulate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
          >
            <Plus size={15} />
            Simulate Webhook
          </button>
        )}
      </div>

      {showSimulate && isAdminOrPM && (
        <SimulateWebhookForm
          register={register}
          errors={errors}
          isPending={simulate.isPending}
          isValid={isValid}
          onSubmit={onSimulateSubmit}
        />
      )}

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-gray-500">
              Total Events
            </span>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {summary.total_events}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-gray-500">
              Pushes / Commits
            </span>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {summary.pushes}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-gray-500">
              Pull Requests
            </span>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {summary.open_prs} open / {summary.merged_prs} merged
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-gray-500">
              Linked Tickets
            </span>
            <p className="mt-2 text-2xl font-bold text-[#14532D]">
              {summary.linked_tickets}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5">
          <Search size={14} className="text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search commit message, repo, or author..."
            className="w-full bg-transparent text-xs text-gray-800 outline-none"
          />
        </div>

        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-800"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>

        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-800"
        >
          <option value="">All Events</option>
          <option value="push">Push</option>
          <option value="pull_request">Pull Request</option>
        </select>
      </div>

      <GitHubActivityFeed
        items={items}
        isLoading={isLoading}
        isError={isError}
      />
    </div>
  );
}
