"use client";

import Link from "next/link";
import {
  ExternalLink,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  Link2,
  Loader2,
} from "lucide-react";
import type { GitHubActivityItem } from "@/types/github.types";

interface GitHubActivityFeedProps {
  items: GitHubActivityItem[];
  isLoading: boolean;
  isError: boolean;
}

export function GitHubActivityFeed({
  items,
  isLoading,
  isError,
}: GitHubActivityFeedProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-sm text-gray-500">
        <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
        Loading GitHub activity...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Failed to load GitHub activity.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-white py-16 text-center text-xs text-gray-500">
        No GitHub activity yet. Send a webhook to{" "}
        <code className="font-mono">/api/v1/webhooks/github</code> or use
        Simulate Webhook above.
      </div>
    );
  }

  return (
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

            <p className="text-sm font-semibold text-gray-900">{item.title}</p>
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
  );
}
