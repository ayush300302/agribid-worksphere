"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  Link2,
  Loader2,
  Plus,
  Search,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  useGitHubActivity,
  useSimulateGitHubEvent,
} from "@/components/hooks/use-github";
import { useProjects } from "@/components/hooks/use-projects";

export default function GitHubActivityPage() {
  const { data: currentUser } = useCurrentUser();
  const isAdminOrPM =
    currentUser?.role === "Admin" || currentUser?.role === "Project Manager";

  const [projectId, setProjectId] = useState("");
  const [eventType, setEventType] = useState("");
  const [search, setSearch] = useState("");

  const [showSimulate, setShowSimulate] = useState(false);
  const [simType, setSimType] = useState<"push" | "pull_request">("push");
  const [simBranch, setSimBranch] = useState("feat/sprint-4");
  const [simTitle, setSimTitle] = useState("");

  const { data: projects = [] } = useProjects();

  const queryParams = useMemo(() => {
    const p: {
      project_id?: number;
      event_type?: string;
      search?: string;
    } = {};
    if (projectId) p.project_id = Number(projectId);
    if (eventType) p.event_type = eventType;
    if (search.trim()) p.search = search.trim();
    return p;
  }, [projectId, eventType, search]);

  const { data, isLoading, isError } = useGitHubActivity(queryParams);
  const simulate = useSimulateGitHubEvent();

  const items = data?.items ?? [];
  const summary = data?.summary;

  function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    if (!simTitle.trim()) return;
    simulate.mutate(
      {
        event_type: simType,
        branch: simBranch.trim() || "main",
        title: simTitle.trim(),
        pr_number: simType === "pull_request" ? 42 : undefined,
        status: simType === "pull_request" ? "opened" : "pushed",
      },
      {
        onSuccess: () => {
          setSimTitle("");
          setShowSimulate(false);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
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
            . Include a ticket key (e.g. <span className="font-mono">AGB-12</span>) to auto-link.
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

      {/* Optional Demo Simulator */}
      {showSimulate && isAdminOrPM && (
        <form
          onSubmit={handleSimulate}
          className="grid gap-3 rounded-xl border border-green-200 bg-green-50/40 p-4 sm:grid-cols-4"
        >
          <select
            value={simType}
            onChange={(e) =>
              setSimType(e.target.value as "push" | "pull_request")
            }
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800"
          >
            <option value="push">Push Commit</option>
            <option value="pull_request">Pull Request</option>
          </select>

          <input
            type="text"
            value={simBranch}
            onChange={(e) => setSimBranch(e.target.value)}
            placeholder="Branch (e.g. feat/sprint-4)"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800"
          />

          <input
            type="text"
            required
            value={simTitle}
            onChange={(e) => setSimTitle(e.target.value)}
            placeholder="Message (e.g. PRRR22-61 fix calendar)"
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800"
          />

          <button
            type="submit"
            disabled={simulate.isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
          >
            {simulate.isPending && (
              <Loader2 size={14} className="animate-spin" />
            )}
            Send Event
          </button>
        </form>
      )}

      {/* Summary KPIs */}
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

      {/* Filters */}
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

      {/* Feed */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-sm text-gray-500">
          <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
          Loading GitHub activity...
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Failed to load GitHub activity.
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white py-16 text-center text-xs text-gray-500">
          No GitHub activity yet. Send a webhook to{" "}
          <code className="font-mono">/api/v1/webhooks/github</code> or use
          Simulate Webhook above.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                    {item.event_type === "pull_request" ? (
                      item.status === "merged" ? (
                        <GitMerge size={12} />
                      ) : (
                        <GitPullRequest size={12} />
                      )
                    ) : (
                      <GitCommitHorizontal size={12} />
                    )}
                    {item.event_type === "pull_request"
                      ? `PR #${item.pr_number ?? ""} (${item.status})`
                      : "Push"}
                  </span>

                  {item.ticket_id && item.ticket_key && (
                    <Link
                      href={`/dashboard/tickets/${item.ticket_id}`}
                      className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-gray-800 hover:bg-green-100 hover:text-[#14532D]"
                    >
                      <Link2 size={11} />
                      {item.ticket_key}
                    </Link>
                  )}

                  <span className="text-[11px] text-gray-400">
                    {item.repository}
                    {item.branch ? ` • ${item.branch}` : ""}
                  </span>
                </div>

                <p className="text-sm font-semibold text-gray-900">
                  {item.title}
                </p>
                <p className="text-xs text-gray-500">
                  by <span className="font-medium">{item.author_name}</span> •{" "}
                  {new Date(item.created_at).toLocaleString("en-IN")}
                </p>
              </div>

              {item.html_url && (
                <a
                  href={item.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  View on GitHub
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
