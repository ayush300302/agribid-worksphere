
"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import {
  Users,
  UserRound,
  UsersRound,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  Network,
  Plus,
  X,
  Loader2,
  UserPlus,
  UserMinus,
  Pencil,
  Archive,
} from "lucide-react";

import { useTeams } from "@/components/hooks/use-teams";
import { useTeamMembers } from "@/components/hooks/use-team-members";
import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useUsers } from "@/components/hooks/use-users";

import {
  useCreateTeam,
  useUpdateTeam,
  useAddTeamMember,
  useRemoveTeamMember,
  useAssignTeamLead,
  useArchiveTeam,
} from "@/components/hooks/use-team-mutations";

import type { Team } from "@/lib/api/teams";

export default function TeamsPage() {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddMemberDialogOpen, setIsAddMemberDialogOpen] = useState(false);

  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");

  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");

  const { data: currentUser } = useCurrentUser();
  const isAdmin = currentUser?.role === "Admin";

  const {
    data: teams = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useTeams();

  const {
    data: members = [],
    isLoading: membersLoading,
    isError: membersError,
  } = useTeamMembers(selectedTeamId ?? 0);

  const createTeamMutation = useCreateTeam();
  const updateTeamMutation = useUpdateTeam();
  const addMemberMutation = useAddTeamMember();
  const removeMemberMutation = useRemoveTeamMember();
  const assignTeamLeadMutation = useAssignTeamLead();
  const archiveTeamMutation = useArchiveTeam();

  const {
    data: availableUsers = [],
    isLoading: usersLoading,
    isError: usersError,
  } = useUsers(isAddMemberDialogOpen);

  const existingMemberIds = new Set(
    members.map((member) => member.user_id)
  );

  const eligibleUsers = availableUsers.filter(
    (user) => user.is_active && !existingMemberIds.has(user.id)
  );

  const statusCode = isAxiosError(error)
    ? error.response?.status
    : undefined;

  // Create team
  const handleCreateTeam = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const trimmedName = teamName.trim();
    const trimmedDescription = teamDescription.trim();

    if (trimmedName.length < 2) return;

    try {
      await createTeamMutation.mutateAsync({
        name: trimmedName,
        description: trimmedDescription || null,
      });

      setTeamName("");
      setTeamDescription("");
      setIsCreateDialogOpen(false);
    } catch (error) {
      console.error("Unable to create team:", error);
    }
  };

  const closeCreateDialog = () => {
    if (createTeamMutation.isPending) return;

    setIsCreateDialogOpen(false);
    setTeamName("");
    setTeamDescription("");
    createTeamMutation.reset();
  };

  // Edit team
  const openEditDialog = (team: Team) => {
    updateTeamMutation.reset();
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamDescription(team.description || "");
    setIsEditDialogOpen(true);
  };

  const closeEditDialog = () => {
    if (updateTeamMutation.isPending) return;

    setIsEditDialogOpen(false);
    setEditingTeam(null);
    setTeamName("");
    setTeamDescription("");
    updateTeamMutation.reset();
  };

  const handleUpdateTeam = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!editingTeam) return;

    const trimmedName = teamName.trim();
    const trimmedDescription = teamDescription.trim();

    if (trimmedName.length < 2) return;

    try {
      await updateTeamMutation.mutateAsync({
        teamId: editingTeam.id,
        data: {
          name: trimmedName,
          description: trimmedDescription || null,
        },
      });

      setIsEditDialogOpen(false);
      setEditingTeam(null);
      setTeamName("");
      setTeamDescription("");
      updateTeamMutation.reset();
    } catch (error) {
      console.error("Unable to update team:", error);
    }
  };

  // Archive team
  const handleArchiveTeam = async (team: Team) => {
    const confirmed = window.confirm(
      `Are you sure you want to archive "${team.name}"?\n\nThe team will disappear from the active directory. Its historical records will be preserved.`
    );

    if (!confirmed) return;

    try {
      await archiveTeamMutation.mutateAsync(team.id);

      if (selectedTeamId === team.id) {
        setSelectedTeamId(null);
      }
    } catch (error) {
      console.error("Unable to archive team:", error);

      window.alert(
        isAxiosError(error)
          ? error.response?.data?.detail || "Unable to archive this team."
          : "Something went wrong while archiving the team."
      );
    }
  };

  // Add team member
  const openAddMemberDialog = () => {
    addMemberMutation.reset();
    setSelectedUserId("");
    setIsAddMemberDialogOpen(true);
  };

  const closeAddMemberDialog = () => {
    if (addMemberMutation.isPending) return;

    setIsAddMemberDialogOpen(false);
    setSelectedUserId("");
    addMemberMutation.reset();
  };

  const handleAddMember = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedTeamId || !selectedUserId) return;

    try {
      await addMemberMutation.mutateAsync({
        teamId: selectedTeamId,
        data: {
          user_id: Number(selectedUserId),
        },
      });

      setIsAddMemberDialogOpen(false);
      setSelectedUserId("");
      addMemberMutation.reset();
    } catch (error) {
      console.error("Unable to add team member:", error);
    }
  };

  // Remove team member
  const handleRemoveMember = async (
    userId: number,
    userName: string
  ) => {
    if (!selectedTeamId) return;

    const confirmed = window.confirm(
      `Are you sure you want to remove ${userName} from this team? Their historical work will be preserved.`
    );

    if (!confirmed) return;

    try {
      await removeMemberMutation.mutateAsync({
        teamId: selectedTeamId,
        userId,
      });
    } catch (error) {
      console.error("Unable to remove team member:", error);

      window.alert(
        isAxiosError(error)
          ? error.response?.data?.detail || "Unable to remove this member."
          : "Something went wrong while removing the member."
      );
    }
  };

  // Assign or change team lead
  const handleAssignTeamLead = async (
    userId: number,
    userName: string
  ) => {
    if (!selectedTeamId) return;

    const confirmed = window.confirm(
      `Are you sure you want to assign ${userName} as the team lead? The current team lead, if any, will be replaced.`
    );

    if (!confirmed) return;

    try {
      await assignTeamLeadMutation.mutateAsync({
        teamId: selectedTeamId,
        data: {
          user_id: userId,
        },
      });
    } catch (error) {
      console.error("Unable to assign team lead:", error);

      window.alert(
        isAxiosError(error)
          ? error.response?.data?.detail || "Unable to assign team lead."
          : "Something went wrong while assigning the team lead."
      );
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-32 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-7xl">
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center shadow-sm">
          {statusCode === 403 ? (
            <>
              <ShieldAlert className="mx-auto h-10 w-10 text-orange-500" />
              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                Access restricted
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                You don't have permission to view team information.
                Contact your administrator if you need access.
              </p>
            </>
          ) : statusCode === 401 ? (
            <>
              <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                Authentication required
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Your session may have expired. Please sign in again.
              </p>
            </>
          ) : (
            <>
              <Network className="mx-auto h-10 w-10 text-gray-400" />
              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                Unable to load teams
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Something went wrong while retrieving team information.
              </p>
              <button
                onClick={() => refetch()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#166534]"
              >
                <RefreshCw size={15} />
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Page heading */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#14532D]">
            Workspace / Team Management
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            Teams
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            View teams and their members across your workspace.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              createTeamMutation.reset();
              setIsCreateDialogOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#166534]"
          >
            <Plus size={17} />
            Create Team
          </button>
        )}
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Total Teams
            </p>
            <div className="rounded-lg bg-green-50 p-2">
              <UsersRound className="h-5 w-5 text-green-700" />
            </div>
          </div>
          <h2 className="mt-4 text-3xl font-bold text-gray-900">
            {teams.length.toString().padStart(2, "0")}
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Teams available to your account
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">
              Team Directory
            </p>
            <div className="rounded-lg bg-blue-50 p-2">
              <Users className="h-5 w-5 text-blue-700" />
            </div>
          </div>
          <h2 className="mt-4 text-3xl font-bold text-gray-900">
            {selectedTeamId ? "01" : "—"}
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            {selectedTeamId
              ? "Team selected"
              : "Select a team to view details"}
          </p>
        </div>
      </section>

      {/* Team directory */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Team Directory
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Teams and their membership information
            </p>
          </div>

          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800">
            {teams.length} teams
          </span>
        </div>

        {teams.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UsersRound className="mx-auto h-10 w-10 text-gray-300" />
            <h3 className="mt-3 text-sm font-semibold text-gray-900">
              No teams found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              There are no teams available to display.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {teams.map((team) => {
              const isSelected = selectedTeamId === team.id;

              return (
                <div key={team.id}>
                  <div className="flex flex-wrap items-center gap-2 px-6 py-4 transition-colors hover:bg-gray-50">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTeamId(isSelected ? null : team.id)
                      }
                      aria-expanded={isSelected}
                      className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-4 py-1 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-green-50">
                          <UsersRound className="h-5 w-5 text-[#14532D]" />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-gray-900">
                            {team.name}
                          </h3>
                          <p className="mt-1 truncate text-xs text-gray-500">
                            {team.description || "No description available"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="hidden text-right sm:block">
                          <p className="text-xs text-gray-400">Team ID</p>
                          <p className="text-sm font-medium text-gray-700">
                            #{team.id}
                          </p>
                        </div>

                        {isSelected ? (
                          <ChevronUp size={18} className="text-gray-400" />
                        ) : (
                          <ChevronDown size={18} className="text-gray-400" />
                        )}
                      </div>
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditDialog(team)}
                          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:border-green-200 hover:bg-green-50 hover:text-[#14532D]"
                          aria-label={`Edit ${team.name}`}
                        >
                          <Pencil size={14} />
                          Edit Team
                        </button>

                        <button
                          type="button"
                          onClick={() => handleArchiveTeam(team)}
                          disabled={archiveTeamMutation.isPending}
                          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          aria-label={`Archive ${team.name}`}
                        >
                          {archiveTeamMutation.isPending ? (
                            <Loader2
                              size={14}
                              className="animate-spin"
                            />
                          ) : (
                            <Archive size={14} />
                          )}
                          {archiveTeamMutation.isPending
                            ? "Archiving..."
                            : "Archive"}
                        </button>
                      </>
                    )}
                  </div>

                  {isSelected && (
                    <div className="border-t border-gray-100 bg-gray-50/70 px-6 py-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-gray-800">
                            Team Members
                          </h4>
                          <p className="mt-1 text-xs text-gray-500">
                            Members assigned to {team.name}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-xs text-gray-500">
                            {membersLoading
                              ? "Loading..."
                              : membersError
                                ? "Unavailable"
                                : `${members.length} members`}
                          </span>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={openAddMemberDialog}
                              disabled={membersLoading || membersError}
                              className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <UserPlus size={15} />
                              Add Member
                            </button>
                          )}
                        </div>
                      </div>

                      {membersLoading ? (
                        <p className="py-5 text-center text-sm text-gray-500">
                          Loading team members...
                        </p>
                      ) : membersError ? (
                        <p className="py-5 text-center text-sm text-red-600">
                          Unable to load members for this team.
                        </p>
                      ) : members.length === 0 ? (
                        <p className="py-5 text-center text-sm text-gray-500">
                          No members found in this team.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {members.map((member) => (
                            <div
                              key={member.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 bg-white p-3"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-50">
                                  <UserRound className="h-4 w-4 text-[#14532D]" />
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-gray-900">
                                    {member.user_name}
                                  </p>
                                  <p className="truncate text-xs text-gray-500">
                                    {member.email}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                                  {member.role}
                                </span>

                                {member.is_team_lead && (
                                  <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800">
                                    Team Lead
                                  </span>
                                )}

                                {isAdmin && !member.is_team_lead && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAssignTeamLead(
                                        member.user_id,
                                        member.user_name
                                      )
                                    }
                                    disabled={assignTeamLeadMutation.isPending}
                                    className="rounded-lg border border-green-200 px-2.5 py-1.5 text-xs font-medium text-green-700 transition hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {assignTeamLeadMutation.isPending
                                      ? "Updating..."
                                      : "Make Lead"}
                                  </button>
                                )}

                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveMember(
                                        member.user_id,
                                        member.user_name
                                      )
                                    }
                                    disabled={removeMemberMutation.isPending}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    aria-label={`Remove ${member.user_name} from team`}
                                  >
                                    {removeMemberMutation.isPending ? (
                                      <Loader2
                                        size={14}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <UserMinus size={14} />
                                    )}
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Team Dialog */}
      {isCreateDialogOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateDialog();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-team-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2
                  id="create-team-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  Create New Team
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Add a new team to your workspace.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateDialog}
                disabled={createTeamMutation.isPending}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="team-name"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Team Name <span className="text-red-500">*</span>
                </label>

                <input
                  id="team-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  placeholder="e.g. Backend Development"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                />

                <p className="mt-1.5 text-xs text-gray-400">
                  Enter a name between 2 and 100 characters.
                </p>
              </div>

              <div>
                <label
                  htmlFor="team-description"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Description
                </label>

                <textarea
                  id="team-description"
                  rows={4}
                  maxLength={1000}
                  value={teamDescription}
                  onChange={(event) =>
                    setTeamDescription(event.target.value)
                  }
                  placeholder="Describe the team's responsibilities..."
                  className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                />
              </div>

              {createTeamMutation.isError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {isAxiosError(createTeamMutation.error)
                    ? createTeamMutation.error.response?.data?.detail ||
                      "Unable to create the team. Please try again."
                    : "Something went wrong while creating the team."}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeCreateDialog}
                  disabled={createTeamMutation.isPending}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    createTeamMutation.isPending ||
                    teamName.trim().length < 2
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {createTeamMutation.isPending && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {createTeamMutation.isPending
                    ? "Creating..."
                    : "Create Team"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Team Dialog */}
      {isEditDialogOpen && isAdmin && editingTeam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditDialog();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-team-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2
                  id="edit-team-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  Edit Team
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Update the team's name or description.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditDialog}
                disabled={updateTeamMutation.isPending}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleUpdateTeam} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="edit-team-name"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Team Name <span className="text-red-500">*</span>
                </label>

                <input
                  id="edit-team-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  placeholder="Enter team name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                />

                <p className="mt-1.5 text-xs text-gray-400">
                  Enter a name between 2 and 100 characters.
                </p>
              </div>

              <div>
                <label
                  htmlFor="edit-team-description"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Description
                </label>

                <textarea
                  id="edit-team-description"
                  rows={4}
                  maxLength={1000}
                  value={teamDescription}
                  onChange={(event) =>
                    setTeamDescription(event.target.value)
                  }
                  placeholder="Describe the team's responsibilities..."
                  className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                />
              </div>

              {updateTeamMutation.isError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {isAxiosError(updateTeamMutation.error)
                    ? updateTeamMutation.error.response?.data?.detail ||
                      "Unable to update the team. Please try again."
                    : "Something went wrong while updating the team."}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeEditDialog}
                  disabled={updateTeamMutation.isPending}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    updateTeamMutation.isPending ||
                    teamName.trim().length < 2
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updateTeamMutation.isPending && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {updateTeamMutation.isPending
                    ? "Saving..."
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Team Member Dialog */}
      {isAddMemberDialogOpen && isAdmin && selectedTeamId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAddMemberDialog();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-member-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2
                  id="add-member-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  Add Team Member
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Select an active workspace user to add to this team.
                </p>
              </div>

              <button
                type="button"
                onClick={closeAddMemberDialog}
                disabled={addMemberMutation.isPending}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="team-member"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Select User <span className="text-red-500">*</span>
                </label>

                {usersLoading ? (
                  <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm text-gray-500">
                    <Loader2 size={16} className="animate-spin" />
                    Loading users...
                  </div>
                ) : usersError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700"
                  >
                    Unable to load workspace users. Please close and try again.
                  </div>
                ) : eligibleUsers.length === 0 ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-gray-500">
                    No eligible active users available to add.
                  </div>
                ) : (
                  <select
                    id="team-member"
                    required
                    value={selectedUserId}
                    onChange={(event) => setSelectedUserId(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                  >
                    <option value="" disabled>
                      Choose a team member
                    </option>
                    {eligibleUsers.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.full_name} ({user.email}) — {user.role}
                      </option>
                    ))}
                  </select>
                )}

                <p className="mt-1.5 text-xs text-gray-400">
                  Inactive users and existing team members are excluded.
                </p>
              </div>

              {addMemberMutation.isError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {isAxiosError(addMemberMutation.error)
                    ? addMemberMutation.error.response?.data?.detail ||
                      "Unable to add this member. Please try again."
                    : "Something went wrong while adding the member."}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeAddMemberDialog}
                  disabled={addMemberMutation.isPending}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    addMemberMutation.isPending ||
                    usersLoading ||
                    usersError ||
                    !selectedUserId ||
                    eligibleUsers.length === 0
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {addMemberMutation.isPending && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {addMemberMutation.isPending
                    ? "Adding..."
                    : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
