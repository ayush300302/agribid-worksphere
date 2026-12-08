"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { useProjects } from "@/components/hooks/use-projects";
import { useTeams } from "@/components/hooks/use-teams";
import {
  FolderKanban,
  Users,
  ListTodo,
  Clock3,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
} from "lucide-react";

export default function DashboardPage() {
  const { user, logout } = useAuth();

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
  } = useProjects();

  const {
    data: teams = [],
    isLoading: teamsLoading,
    isError: teamsError,
  } = useTeams();

  const stats = [
    {
      label: "Total Projects",
      value: projectsLoading
        ? "..."
        : projectsError
          ? "—"
          : String(projects.length).padStart(2, "0"),
      description: "Workspace projects",
      icon: FolderKanban,
      color: "text-green-700",
      bg: "bg-green-50",
    },
    {
      label: "Total Teams",
      value: teamsLoading
        ? "..."
        : teamsError
          ? "—"
          : String(teams.length).padStart(2, "0"),
      description: "Across the workspace",
      icon: Users,
      color: "text-blue-700",
      bg: "bg-blue-50",
    },
    {
      label: "Workspace Members",
      value: "—",
      description: "Member statistics coming soon",
      icon: Users,
      color: "text-violet-700",
      bg: "bg-violet-50",
    },
    {
      label: "Tasks",
      value: "—",
      description: "Coming in Sprint 2",
      icon: ListTodo,
      color: "text-orange-700",
      bg: "bg-orange-50",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Welcome Section */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#14532D]">
            Workspace Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            Welcome back, {user?.full_name || "User"}!
          </h1>
          <p className="mt-2 text-sm text-gray-500">
           Here&apos;s what&apos;s happening. across your workspace.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600">
          <CalendarDays size={16} />
          <span>Workspace Overview</span>
        </div>
      </section>

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  {stat.label}
                </p>
                <div className={`rounded-lg p-2 ${stat.bg}`}>
                  <Icon size={19} className={stat.color} />
                </div>
              </div>

              <h2 className="mt-4 text-3xl font-bold text-gray-900">
                {stat.value}
              </h2>

              <p className="mt-1 text-xs text-gray-500">{stat.description}</p>
            </div>
          );
        })}
      </section>

      {/* Recent Projects */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Recent Projects
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              An overview of your workspace projects
            </p>
          </div>

          <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
            Project Overview
            <ArrowUpRight size={14} />
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {projectsLoading ? (
            <p className="px-6 py-8 text-center text-sm text-gray-500">
              Loading projects...
            </p>
          ) : projectsError ? (
            <p className="px-6 py-8 text-center text-sm text-red-600">
              Unable to load projects. Please refresh and try again.
            </p>
          ) : projects.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-gray-500">
              No projects found.
            </p>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                className="px-6 py-5 transition-colors hover:bg-gray-50"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-1 rounded-full bg-green-600" />

                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">
                        {project.name}
                      </h3>
                      <p className="mt-1 text-xs text-gray-500">
                        {project.key} ·{" "}
                        {project.description || "No description"}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                    {project.status}
                  </span>
                </div>

                <div className="ml-[52px] mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500">
                  <span>Start: {project.start_date || "Not set"}</span>
                  <span>End: {project.end_date || "Not set"}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Workspace Account */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50">
            <CircleCheck size={20} className="text-[#14532D]" />
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-900">
              Signed in as {user?.full_name || "User"}
            </p>
            <p className="text-xs text-gray-500">{user?.email}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
        >
          Logout
        </button>
      </section>

      <p className="text-center text-xs text-gray-400">
        AgriBid WorkSphere · Internal Project Management Platform
      </p>
    </div>
  );
}
