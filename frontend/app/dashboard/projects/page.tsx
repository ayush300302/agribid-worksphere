"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Eye,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Search,
  Users,
  X,
  UserPlus,
  UserMinus,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import {
  RichTextEditor,
  stripHtmlToPlainText,
} from "@/components/ui/rich-text-editor";
import { useProjectManagers } from "@/components/hooks/use-users";
import { useTeams } from "@/components/hooks/use-teams";
import {
  useProjects,
  useProjectMembers,
} from "@/components/hooks/use-projects";
import { useTeamMembers } from "@/components/hooks/use-team-members";

import {
  useCreateProject,
  useUpdateProject,
  useArchiveProject,
  useAddProjectMember,
  useUpdateProjectMemberPermission,
  useRemoveProjectMember,
} from "@/components/hooks/use-project-mutations";

import type { Project, ProjectCreate, ProjectUpdate } from "@/lib/api/projects";

import type { TeamMember } from "@/lib/api/teams";

const PROJECT_STATUSES = [
  "Planning",
  "Active",
  "On Hold",
  "Completed",
] as const;

type ProjectStatus = (typeof PROJECT_STATUSES)[number];

interface ProjectFormState {
  name: string;
  key: string;
  description: string;
  icon: string;
  project_manager_id: string;
  team_id: string;
  start_date: string;
  end_date: string;
  status: ProjectStatus;
  visibility: string;
}

const initialForm: ProjectFormState = {
  name: "",
  key: "",
  description: "",
  icon: "",
  project_manager_id: "",
  team_id: "",
  start_date: "",
  end_date: "",
  status: "Planning",
  visibility: "Private",
};

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
      return detail
        .map((item: { msg?: string }) => item.msg)
        .filter(Boolean)
        .join(", ");
    }

    return error.response?.data?.message || error.message;
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function formatDate(date: string | null): string {
  if (!date) return "Not set";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusClasses(status: string): string {
  switch (status) {
    case "Active":
      return "bg-green-100 text-green-800";
    case "Planning":
      return "bg-blue-100 text-blue-800";
    case "On Hold":
      return "bg-amber-100 text-amber-800";
    case "Completed":
      return "bg-gray-100 text-gray-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function getRoleClasses(role: string): string {
  switch (role) {
    case "Developer":
      return "bg-blue-50 text-blue-700";
    case "Tester":
      return "bg-purple-50 text-purple-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function ProjectsPage() {
  const { data: currentUser, isLoading: userLoading } = useCurrentUser();

  const isAdmin = currentUser?.role === "Admin";
  const isProjectManager = currentUser?.role === "Project Manager";
  const isDeveloper = currentUser?.role === "Developer";
  const isTester = currentUser?.role === "Tester";

  const canManageProjects = isAdmin || isProjectManager;
  const canViewProjects = canManageProjects || isDeveloper || isTester;

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
    error: projectsErrorObject,
    refetch: refetchProjects,
  } = useProjects();

  const {
    data: projectManagers = [],
    isLoading: projectManagersLoading,
    isError: projectManagersError,
    error: projectManagersErrorObject,
  } = useProjectManagers(canManageProjects);

  const { data: teams = [], isLoading: teamsLoading } = useTeams();

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const archiveProject = useArchiveProject();

  const addProjectMember = useAddProjectMember();
  const updateMemberPermission = useUpdateProjectMemberPermission();
  const removeProjectMember = useRemoveProjectMember();

  const [managingProject, setManagingProject] = useState<Project | null>(null);

  const {
    data: projectMembers = [],
    isLoading: projectMembersLoading,
    isError: projectMembersError,
    error: projectMembersErrorObject,
    refetch: refetchProjectMembers,
  } = useProjectMembers(managingProject?.id ?? 0);

  const {
    data: teamMembers = [],
    isLoading: teamMembersLoading,
    isError: teamMembersError,
    error: teamMembersErrorObject,
  } = useTeamMembers(managingProject?.team_id ?? 0);

  const [memberActionError, setMemberActionError] = useState("");
  const [memberActionSuccess, setMemberActionSuccess] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [allowCreateTickets, setAllowCreateTickets] = useState(false);
  const [updatingPermissionUserId, setUpdatingPermissionUserId] = useState<
    number | null
  >(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectFormState>(initialForm);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Resolve the currently selected team.
  const selectedTeam = useMemo(
    () => teams.find((team) => String(team.id) === form.team_id),
    [teams, form.team_id],
  );

  const selectedTeamHasProjectManager =
    selectedTeam?.project_manager_id != null;

  // Only active project memberships are displayed as current members.
  const activeProjectMembers = useMemo(
    () => projectMembers.filter((member) => member.left_at === null),
    [projectMembers],
  );

  // Only active team members with Developer or Tester roles
  // can be assigned to a project.
  const eligibleMembers = useMemo(() => {
    const assignedUserIds = new Set(
      activeProjectMembers.map((member) => member.user_id),
    );

    return teamMembers.filter(
      (member: TeamMember) =>
        (member.role === "Developer" || member.role === "Tester") &&
        member.left_at === null &&
        !assignedUserIds.has(member.user_id),
    );
  }, [teamMembers, activeProjectMembers]);

  const filteredProjects = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return projects.filter((project) => {
      const matchesSearch =
        !normalizedSearch ||
        project.name.toLowerCase().includes(normalizedSearch) ||
        project.key.toLowerCase().includes(normalizedSearch) ||
        (project.description || "").toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "All" || project.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: projects.length,
      active: projects.filter((project) => project.status === "Active").length,
      planning: projects.filter((project) => project.status === "Planning")
        .length,
      completed: projects.filter((project) => project.status === "Completed")
        .length,
    }),
    [projects],
  );

  function openCreateModal() {
    if (!canManageProjects) return;

    setEditingProject(null);
    setForm(initialForm);
    setFormError("");
    setSuccessMessage("");
    setShowModal(true);
  }

  function openEditModal(project: Project) {
    if (!canManageProjects) return;

    setEditingProject(project);

    setForm({
      name: project.name,
      key: project.key,
      description: project.description || "",
      icon: project.icon || "",
      project_manager_id: String(project.project_manager_id),
      team_id: String(project.team_id),
      start_date: project.start_date || "",
      end_date: project.end_date || "",
      status: PROJECT_STATUSES.includes(project.status as ProjectStatus)
        ? (project.status as ProjectStatus)
        : "Planning",
      visibility: project.visibility || "Private",
    });

    setFormError("");
    setSuccessMessage("");
    setShowModal(true);
  }

  function closeModal() {
    if (createProject.isPending || updateProject.isPending) return;

    setShowModal(false);
    setEditingProject(null);
    setForm(initialForm);
    setFormError("");
  }

  function updateForm<K extends keyof ProjectFormState>(
    field: K,
    value: ProjectFormState[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // A team's designated Project Manager is automatically selected.
  function handleTeamChange(teamId: string) {
    const selected = teams.find((team) => String(team.id) === teamId);

    setForm((previous) => ({
      ...previous,
      team_id: teamId,
      project_manager_id: selected?.project_manager_id
        ? String(selected.project_manager_id)
        : "",
    }));

    setFormError("");
  }

  function openManageMembers(project: Project) {
    if (!canManageProjects) return;

    setManagingProject(project);
    setMemberActionError("");
    setMemberActionSuccess("");
    setSelectedMemberId("");
    setAllowCreateTickets(false);
  }

  function closeManageMembers() {
    if (
      addProjectMember.isPending ||
      removeProjectMember.isPending ||
      updateMemberPermission.isPending
    ) {
      return;
    }

    setManagingProject(null);
    setMemberActionError("");
    setMemberActionSuccess("");
    setSelectedMemberId("");
    setAllowCreateTickets(false);
  }

  async function handleAddMember() {
    if (!managingProject || !canManageProjects || !selectedMemberId) return;

    setMemberActionError("");
    setMemberActionSuccess("");

    try {
      await addProjectMember.mutateAsync({
        projectId: managingProject.id,
        data: {
          user_id: Number(selectedMemberId),
          can_create_tickets: allowCreateTickets,
        },
      });

      setMemberActionSuccess("Member added to the project successfully.");
      setSelectedMemberId("");
      setAllowCreateTickets(false);
    } catch (error) {
      setMemberActionError(getErrorMessage(error));
    }
  }

  async function handleToggleCreateTicketPermission(
    userId: number,
    memberName: string,
    nextValue: boolean,
  ) {
    if (!managingProject || !canManageProjects) return;

    setMemberActionError("");
    setMemberActionSuccess("");
    setUpdatingPermissionUserId(userId);

    try {
      await updateMemberPermission.mutateAsync({
        projectId: managingProject.id,
        userId,
        data: { can_create_tickets: nextValue },
      });

      setMemberActionSuccess(
        nextValue
          ? `${memberName} can now create tickets in this project.`
          : `Ticket creation permission removed for ${memberName}.`,
      );
    } catch (error) {
      setMemberActionError(getErrorMessage(error));
    } finally {
      setUpdatingPermissionUserId(null);
    }
  }

  async function handleRemoveMember(userId: number, memberName: string) {
    if (!managingProject || !canManageProjects) return;

    const confirmed = window.confirm(
      `Are you sure you want to remove ${memberName} from "${managingProject.name}"?`,
    );

    if (!confirmed) return;

    setMemberActionError("");
    setMemberActionSuccess("");

    try {
      await removeProjectMember.mutateAsync({
        projectId: managingProject.id,
        userId,
      });

      setMemberActionSuccess(
        `${memberName} was removed from the project successfully.`,
      );
    } catch (error) {
      setMemberActionError(getErrorMessage(error));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManageProjects) return;

    setFormError("");
    setSuccessMessage("");

    if (!form.name.trim() || !form.key.trim()) {
      setFormError("Project name and project key are required.");
      return;
    }

    if (!form.team_id) {
      setFormError("Please select a Team.");
      return;
    }

    if (!selectedTeam || !selectedTeam.project_manager_id) {
      setFormError(
        "The selected team does not have a designated Project Manager. Please ask an Admin to assign one.",
      );
      return;
    }

    if (Number(form.project_manager_id) !== selectedTeam.project_manager_id) {
      setFormError(
        "The Project Manager does not match the selected team's designated Project Manager. Please select the team again.",
      );
      return;
    }

    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setFormError("End date cannot be earlier than start date.");
      return;
    }

    const payload: ProjectCreate = {
      name: form.name.trim(),
      key: form.key.trim().toUpperCase(),
      description: form.description.trim() || null,
      icon: form.icon.trim() || null,
      project_manager_id: selectedTeam.project_manager_id,
      team_id: Number(form.team_id),
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      status: form.status,
      visibility: form.visibility || null,
    };

    try {
      if (editingProject) {
        const updatePayload: ProjectUpdate = payload;

        await updateProject.mutateAsync({
          projectId: editingProject.id,
          data: updatePayload,
        });

        setSuccessMessage("Project updated successfully.");
      } else {
        await createProject.mutateAsync(payload);
        setSuccessMessage("Project created successfully.");
      }

      setShowModal(false);
      setEditingProject(null);
      setForm(initialForm);
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  }

  async function handleArchive(project: Project) {
    if (!canManageProjects) return;

    const confirmed = window.confirm(
      `Are you sure you want to archive "${project.name}"?`,
    );

    if (!confirmed) return;

    setSuccessMessage("");
    setActionError("");

    try {
      await archiveProject.mutateAsync(project.id);
      setSuccessMessage(`${project.name} was archived successfully.`);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  }

  if (userLoading || projectsLoading) {
    return (
      <div className="min-h-screen bg-[#FAFCFA] p-6 md:p-8">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-9 w-56 rounded-lg bg-gray-200" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-28 rounded-xl bg-gray-200" />
            ))}
          </div>

          <div className="h-16 rounded-xl bg-gray-200" />
          <div className="h-64 rounded-xl bg-gray-200" />
        </div>
      </div>
    );
  }

  if (!canViewProjects) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFCFA] p-6">
        <div className="max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <CircleAlert className="mx-auto mb-4 text-amber-600" size={38} />

          <h2 className="text-xl font-bold text-gray-900">Access restricted</h2>

          <p className="mt-2 text-sm text-gray-500">
            You do not have permission to access projects.
          </p>
        </div>
      </div>
    );
  }

  if (projectsError) {
    return (
      <div className="min-h-screen bg-[#FAFCFA] p-6 md:p-8">
        <div className="mx-auto max-w-7xl rounded-xl border border-red-200 bg-white p-6">
          <div className="flex items-center gap-3 text-red-700">
            <CircleAlert size={22} />
            <h2 className="font-semibold">Unable to load projects</h2>
          </div>

          <p className="mt-2 text-sm text-gray-600">
            {getErrorMessage(projectsErrorObject)}
          </p>

          <button
            onClick={() => refetchProjects()}
            className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFCFA] p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-7">
        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <FolderKanban size={16} />
              Workspace
              <span>/</span>
              <span className="font-medium text-[#14532D]">Projects</span>
            </div>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
              {canManageProjects ? "Project Directory" : "My Projects"}
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              {canManageProjects
                ? "Create, organize, and manage your workspace projects."
                : "View the projects you have been assigned to."}
            </p>
          </div>

          {canManageProjects && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800"
            >
              <Plus size={18} />
              Create Project
            </button>
          )}
        </div>

        {/* Notifications */}
        {actionError && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <CircleAlert size={18} />
            {actionError}

            <button
              onClick={() => setActionError("")}
              className="ml-auto"
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <CheckCircle2 size={18} />
            {successMessage}

            <button
              onClick={() => setSuccessMessage("")}
              className="ml-auto"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Projects",
              value: stats.total,
              icon: FolderKanban,
              color: "bg-green-50 text-[#14532D]",
            },
            {
              label: "Active Projects",
              value: stats.active,
              icon: CheckCircle2,
              color: "bg-emerald-50 text-emerald-700",
            },
            {
              label: "In Planning",
              value: stats.planning,
              icon: CalendarDays,
              color: "bg-blue-50 text-blue-700",
            },
            {
              label: "Completed",
              value: stats.completed,
              icon: Archive,
              color: "bg-gray-100 text-gray-700",
            },
          ].map((stat) => {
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

                  <div className={`rounded-lg p-2 ${stat.color}`}>
                    <Icon size={19} />
                  </div>
                </div>

                <p className="mt-3 text-3xl font-bold text-gray-900">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Search and filters */}
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by project name, key, or description..."
              className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div className="relative min-w-44">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-4 py-2.5 pr-10 text-sm text-gray-700 outline-none focus:border-[#14532D]"
            >
              <option value="All">All statuses</option>

              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <ChevronDown
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
          </div>
        </div>

        {/* Project list */}
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">
                {canManageProjects ? "All Projects" : "Assigned Projects"}
              </h2>

              <p className="mt-0.5 text-xs text-gray-500">
                Showing {filteredProjects.length} of {projects.length} projects
              </p>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-[#14532D]">
                <FolderKanban size={27} />
              </div>

              <h3 className="mt-4 font-semibold text-gray-900">
                {projects.length === 0
                  ? "No projects assigned yet"
                  : "No matching projects"}
              </h3>

              <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
                {projects.length === 0
                  ? canManageProjects
                    ? "Create your first project to get started."
                    : "You will see projects here when a Project Manager adds you as a project member."
                  : "Try changing your search or status filter."}
              </p>

              {projects.length === 0 && canManageProjects && (
                <button
                  onClick={openCreateModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
                >
                  <Plus size={17} />
                  Create Project
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredProjects.map((project) => {
                const manager = projectManagers.find(
                  (user) => user.id === project.project_manager_id,
                );

                const team = teams.find((item) => item.id === project.team_id);

                return (
                  <div
                    key={project.id}
                    className="flex flex-col gap-4 px-5 py-5 transition hover:bg-green-50/30 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-[#14532D]">
                        <FolderKanban size={23} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-gray-900">
                            {project.name}
                          </h3>

                          <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
                            {project.key}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClasses(project.status)}`}
                          >
                            {project.status}
                          </span>
                        </div>

                        <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                          {stripHtmlToPlainText(project.description) ||
                            "No project description provided."}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                          <span className="inline-flex items-center gap-1.5">
                            <Users size={14} />
                            {project.team_name ||
                              team?.name ||
                              `Team #${project.team_id}`}
                          </span>

                          <span>
                            Manager:{" "}
                            {project.project_manager_name ||
                              manager?.full_name ||
                              `User #${project.project_manager_id}`}
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays size={14} />
                            {formatDate(project.start_date)}
                            {" – "}
                            {formatDate(project.end_date)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Project actions & management controls */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
                      <Link
                        href={`/dashboard/projects/${project.id}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D]"
                      >
                        <Eye size={15} />
                        Overview
                      </Link>

                      {canManageProjects && (
                        <>
                          <button
                            onClick={() => openManageMembers(project)}
                            className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-medium text-[#14532D] transition hover:bg-green-50"
                          >
                            <Users size={15} />
                            Manage Members
                          </button>

                          <button
                            onClick={() => openEditModal(project)}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D]"
                          >
                            <Pencil size={15} />
                            Edit
                          </button>

                          <button
                            onClick={() => handleArchive(project)}
                            disabled={archiveProject.isPending}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {archiveProject.isPending ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : (
                              <Archive size={15} />
                            )}
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Manage Members modal */}
        {canManageProjects && managingProject && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="text-[#14532D]" size={21} />
                    <h2 className="text-xl font-bold text-gray-900">
                      Manage Project Members
                    </h2>
                  </div>

                  <p className="mt-1 text-sm text-gray-500">
                    {managingProject.name} ({managingProject.key})
                  </p>
                </div>

                <button
                  onClick={closeManageMembers}
                  disabled={
                    addProjectMember.isPending || removeProjectMember.isPending
                  }
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                  aria-label="Close member management"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6 p-6">
                {/* Member notifications */}
                {memberActionError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <CircleAlert size={17} className="mt-0.5 shrink-0" />
                    <span>{memberActionError}</span>
                  </div>
                )}

                {memberActionSuccess && (
                  <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                    <span>{memberActionSuccess}</span>
                  </div>
                )}

                {/* Current members */}
                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        Assigned Members
                      </h3>
                      <p className="mt-0.5 text-xs text-gray-500">
                        People currently assigned to this project
                      </p>
                    </div>

                    <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#14532D]">
                      {activeProjectMembers.length} members
                    </span>
                  </div>

                  {projectMembersLoading ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 py-10 text-sm text-gray-500">
                      <Loader2 size={18} className="animate-spin" />
                      Loading project members...
                    </div>
                  ) : projectMembersError ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm text-red-700">
                        {getErrorMessage(projectMembersErrorObject)}
                      </p>

                      <button
                        onClick={() => refetchProjectMembers()}
                        className="mt-2 text-sm font-semibold text-red-800 underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : activeProjectMembers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-300 px-5 py-8 text-center">
                      <Users className="mx-auto text-gray-400" size={27} />

                      <p className="mt-2 text-sm font-medium text-gray-700">
                        No members assigned yet
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Add Developers or Testers from the assigned team below.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                      {activeProjectMembers.map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-50 font-semibold text-[#14532D]">
                              {(member.user_name || "U")
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-gray-900">
                                {member.user_name || `User #${member.user_id}`}
                              </p>

                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                {member.email && (
                                  <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                                    <Mail size={12} />
                                    {member.email}
                                  </span>
                                )}

                                {member.role && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${getRoleClasses(member.role)}`}
                                  >
                                    {member.role}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleCreateTicketPermission(
                                  member.user_id,
                                  member.user_name || `User #${member.user_id}`,
                                  !member.can_create_tickets,
                                )
                              }
                              disabled={
                                updatingPermissionUserId === member.user_id ||
                                removeProjectMember.isPending
                              }
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                member.can_create_tickets
                                  ? "border-green-300 bg-green-50 text-[#14532D] hover:bg-green-100"
                                  : "border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100"
                              }`}
                            >
                              {updatingPermissionUserId === member.user_id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <ShieldCheck size={14} />
                              )}
                              {member.can_create_tickets
                                ? "Can Create Tickets"
                                : "Allow Ticket Creation"}
                            </button>

                            <button
                              onClick={() =>
                                handleRemoveMember(
                                  member.user_id,
                                  member.user_name || `User #${member.user_id}`,
                                )
                              }
                              disabled={removeProjectMember.isPending}
                              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {removeProjectMember.isPending ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <UserMinus size={15} />
                              )}
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Add members */}
                <section className="border-t border-gray-100 pt-5">
                  <div className="mb-3">
                    <h3 className="font-semibold text-gray-900">
                      Add Team Members
                    </h3>

                    <p className="mt-0.5 text-xs text-gray-500">
                      Only active Developers and Testers from this project&apos;s
                      assigned team can be added.
                    </p>
                  </div>

                  {teamMembersLoading ? (
                    <div className="flex items-center gap-2 rounded-xl border border-gray-200 p-4 text-sm text-gray-500">
                      <Loader2 size={17} className="animate-spin" />
                      Loading team members...
                    </div>
                  ) : teamMembersError ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm text-red-700">
                        {getErrorMessage(teamMembersErrorObject)}
                      </p>
                    </div>
                  ) : eligibleMembers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-300 px-5 py-7 text-center">
                      <ShieldCheck
                        className="mx-auto text-gray-400"
                        size={25}
                      />

                      <p className="mt-2 text-sm font-medium text-gray-700">
                        No eligible members available
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        All active Developers and Testers from this team may
                        already be assigned, or the team has no eligible
                        members.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <select
                          value={selectedMemberId}
                          onChange={(event) =>
                            setSelectedMemberId(event.target.value)
                          }
                          disabled={
                            addProjectMember.isPending || projectMembersLoading
                          }
                          className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D] disabled:bg-gray-100"
                        >
                          <option value="">Select a team member</option>

                          {eligibleMembers.map((member) => (
                            <option key={member.user_id} value={member.user_id}>
                              {member.user_name} — {member.role}
                            </option>
                          ))}
                        </select>

                        <button
                          onClick={handleAddMember}
                          disabled={
                            !selectedMemberId ||
                            addProjectMember.isPending ||
                            projectMembersLoading
                          }
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {addProjectMember.isPending ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <UserPlus size={16} />
                          )}
                          Add Member
                        </button>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                        <input
                          type="checkbox"
                          checked={allowCreateTickets}
                          onChange={(event) =>
                            setAllowCreateTickets(event.target.checked)
                          }
                          className="h-4 w-4 rounded border-gray-300 text-[#14532D] focus:ring-[#14532D]"
                        />
                        Allow this member to create tickets immediately
                      </label>
                    </div>
                  )}
                </section>

                <div className="flex justify-end border-t border-gray-100 pt-4">
                  <button
                    onClick={closeManageMembers}
                    disabled={
                      addProjectMember.isPending ||
                      removeProjectMember.isPending ||
                      updateMemberPermission.isPending
                    }
                    className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create / Edit modal */}
        {canManageProjects && showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingProject ? "Edit Project" : "Create Project"}
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {editingProject
                      ? "Update the project details below."
                      : "Enter the details to create a new project."}
                  </p>
                </div>

                <button
                  onClick={closeModal}
                  disabled={createProject.isPending || updateProject.isPending}
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 p-6">
                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <CircleAlert size={17} className="mt-0.5 shrink-0" />
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Project Name */}
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Project Name *
                    </label>

                    <input
                      required
                      maxLength={150}
                      value={form.name}
                      onChange={(event) =>
                        updateForm("name", event.target.value)
                      }
                      placeholder="Enter project name"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                    />
                  </div>

                  {/* Project Key */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Project Key *
                    </label>

                    <input
                      required
                      minLength={2}
                      maxLength={20}
                      value={form.key}
                      onChange={(event) =>
                        updateForm(
                          "key",
                          event.target.value.toUpperCase().replace(/\s/g, ""),
                        )
                      }
                      placeholder="e.g. AGRI"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Status
                    </label>

                    <select
                      value={form.status}
                      onChange={(event) =>
                        updateForm(
                          "status",
                          event.target.value as ProjectStatus,
                        )
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
                    >
                      {PROJECT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Project Manager: automatically assigned from Team */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Project Manager *
                    </label>

                    <input
                      type="text"
                      readOnly
                      value={
                        projectManagers.find(
                          (manager) =>
                            String(manager.id) === form.project_manager_id,
                        )?.full_name || ""
                      }
                      placeholder={
                        teamsLoading
                          ? "Loading team information..."
                          : "Select a team first"
                      }
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700 outline-none"
                    />

                    {!form.team_id && (
                      <p className="mt-1 text-xs text-gray-500">
                        Select a team to automatically assign its designated
                        Project Manager.
                      </p>
                    )}

                    {form.team_id && !selectedTeamHasProjectManager && (
                      <p className="mt-1 text-xs text-red-600">
                        This team does not have a designated Project Manager.
                        Ask an Admin to assign one before creating a project.
                      </p>
                    )}

                    {selectedTeamHasProjectManager &&
                      !projectManagersLoading &&
                      !projectManagersError &&
                      !projectManagers.some(
                        (manager) =>
                          manager.id === selectedTeam?.project_manager_id,
                      ) && (
                        <p className="mt-1 text-xs text-red-600">
                          The designated Project Manager could not be loaded.
                          Please refresh and try again.
                        </p>
                      )}

                    {projectManagersError && (
                      <p className="mt-1 text-xs text-red-700">
                        {getErrorMessage(projectManagersErrorObject)}
                      </p>
                    )}
                  </div>

                  {/* Team */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Team *
                    </label>

                    <select
                      required
                      value={form.team_id}
                      onChange={(event) => handleTeamChange(event.target.value)}
                      disabled={teamsLoading}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D] disabled:bg-gray-100"
                    >
                      <option value="">
                        {teamsLoading ? "Loading teams..." : "Select team"}
                      </option>

                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                          {team.project_manager_id
                            ? ""
                            : " (No Project Manager assigned)"}
                        </option>
                      ))}
                    </select>

                    {!teamsLoading && teams.length === 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        No teams are available. Create a team first.
                      </p>
                    )}
                  </div>

                  {/* Start Date */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Start Date
                    </label>

                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(event) =>
                        updateForm("start_date", event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
                    />
                  </div>

                  {/* End Date */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      End Date
                    </label>

                    <input
                      type="date"
                      min={form.start_date || undefined}
                      value={form.end_date}
                      onChange={(event) =>
                        updateForm("end_date", event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
                    />
                  </div>

                  {/* Visibility */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Visibility
                    </label>

                    <select
                      value={form.visibility}
                      onChange={(event) =>
                        updateForm("visibility", event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
                    >
                      <option value="Private">Private</option>
                      <option value="Public">Public</option>
                    </select>
                  </div>

                  {/* Project Icon / Logo URL */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Project Icon / Logo URL
                    </label>

                    <input
                      type="text"
                      maxLength={500}
                      value={form.icon}
                      onChange={(event) =>
                        updateForm("icon", event.target.value)
                      }
                      placeholder="Optional icon name or URL"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#14532D]"
                    />
                  </div>

                  {/* Description */}
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Description
                    </label>

                    <RichTextEditor
                      value={form.description}
                      onChange={(html) => updateForm("description", html)}
                      disabled={
                        createProject.isPending || updateProject.isPending
                      }
                      placeholder="Describe the purpose and scope of this project..."
                    />

                    <p className="mt-1 text-right text-xs text-gray-400">
                      {stripHtmlToPlainText(form.description).length} chars ({form.description.length}/5000 raw)
                    </p>
                  </div>
                </div>

                {/* Form actions */}
                <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={
                      createProject.isPending || updateProject.isPending
                    }
                    className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      createProject.isPending ||
                      updateProject.isPending ||
                      projectManagersLoading ||
                      projectManagersError ||
                      teamsLoading ||
                      !form.team_id ||
                      !selectedTeamHasProjectManager ||
                      !form.project_manager_id
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {createProject.isPending || updateProject.isPending ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Saving...
                      </>
                    ) : editingProject ? (
                      "Save Changes"
                    ) : (
                      "Create Project"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
