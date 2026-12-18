"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import {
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
  ShieldCheck,
  KeyRound,
  Trash2,
  Check,
  Box,
  Search,
  SlidersHorizontal,
  Columns3,
} from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { RichTextEditor } from "@/components/ui/rich-text-editor";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  useTeams,
  useTeamPermissions,
  useMyTeamPermission,
  useEligibleTeamMembers,
} from "@/components/hooks/use-teams";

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
  useGrantTeamPermission,
  useUpdateTeamPermission,
  useRevokeTeamPermission,
} from "@/components/hooks/use-team-mutations";

import type { Team } from "@/lib/api/teams";

export default function TeamsPage() {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddMemberDialogOpen, setIsAddMemberDialogOpen] = useState(false);

  const [isMemberComboboxOpen, setIsMemberComboboxOpen] = useState(false);
  const [isCreateMemberComboboxOpen, setIsCreateMemberComboboxOpen] =
    useState(false);

  const [selectedCreateMemberIds, setSelectedCreateMemberIds] = useState<
    number[]
  >([]);

  const [isAddingCreateTeamMembers, setIsAddingCreateTeamMembers] =
    useState(false);

  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");

  const [selectedCreateProjectManagerId, setSelectedCreateProjectManagerId] =
    useState("");

  const [selectedEditProjectManagerId, setSelectedEditProjectManagerId] =
    useState("");

  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");

  const [permissionUserId, setPermissionUserId] = useState("");
  const [permissionLevel, setPermissionLevel] = useState<"view" | "manage">(
    "view",
  );
  const [teamSearch, setTeamSearch] = useState("");
  const [onlyJoined, setOnlyJoined] = useState(false);
  const [showIdentifierCol, setShowIdentifierCol] = useState(true);
  const [showProjectsCol, setShowProjectsCol] = useState(true);
  const [showSubMeta, setShowSubMeta] = useState(false);

  const { data: currentUser } = useCurrentUser();
  const isAdmin = currentUser?.role === "Admin";

  const { data: teams = [], isLoading, isError, error, refetch } = useTeams();

  const {
    data: members = [],
    isLoading: membersLoading,
    isError: membersError,
  } = useTeamMembers(selectedTeamId ?? 0);

  const { data: myTeamPermission, isLoading: myPermissionLoading } =
    useMyTeamPermission(selectedTeamId ?? 0, selectedTeamId !== null);

  const {
    data: teamPermissions = [],
    isLoading: permissionsLoading,
    isError: permissionsError,
    error: permissionsErrorData,
  } = useTeamPermissions(
    selectedTeamId ?? 0,
    isAdmin && selectedTeamId !== null,
  );

  const {
    data: eligibleUsers = [],
    isLoading: eligibleUsersLoading,
    isError: eligibleUsersError,
  } = useEligibleTeamMembers(
    selectedTeamId ?? 0,
    isAddMemberDialogOpen &&
      selectedTeamId !== null &&
      (isAdmin || myTeamPermission?.can_manage === true),
  );

  const {
    data: availableUsers = [],
    isLoading: usersLoading,
    isError: usersError,
  } = useUsers(isAdmin);

  const canManageTeam = isAdmin || myTeamPermission?.can_manage === true;

  const createTeamMutation = useCreateTeam();
  const updateTeamMutation = useUpdateTeam();
  const addMemberMutation = useAddTeamMember();
  const removeMemberMutation = useRemoveTeamMember();
  const assignTeamLeadMutation = useAssignTeamLead();
  const archiveTeamMutation = useArchiveTeam();

  const grantPermissionMutation = useGrantTeamPermission();
  const updatePermissionMutation = useUpdateTeamPermission();
  const revokePermissionMutation = useRevokeTeamPermission();

  const activeProjectManagers = availableUsers.filter(
    (user) => user.is_active && user.role === "Project Manager",
  );

  const eligibleProjectManagers = activeProjectManagers.filter(
    (user) =>
      !teamPermissions.some((permission) => permission.user_id === user.id),
  );

  const eligibleCreateTeamMembers = availableUsers.filter(
    (user) =>
      user.is_active && (user.role === "Developer" || user.role === "Tester"),
  );

  const selectedCreateTeamMembers = eligibleCreateTeamMembers.filter((user) =>
    selectedCreateMemberIds.includes(user.id),
  );

  const selectedEligibleUser = eligibleUsers.find(
    (user) => String(user.id) === selectedUserId,
  );

  const statusCode = isAxiosError(error) ? error.response?.status : undefined;

  // --------------------------------------------------
  // CREATE TEAM
  // --------------------------------------------------

  const resetCreateTeamForm = () => {
    setTeamName("");
    setTeamDescription("");
    setSelectedCreateProjectManagerId("");
    setSelectedCreateMemberIds([]);
    setIsCreateMemberComboboxOpen(false);
    createTeamMutation.reset();
  };

  const handleCreateTeam = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = teamName.trim();
    const trimmedDescription = teamDescription.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) return;

    if (
      !isAdmin ||
      isAddingCreateTeamMembers ||
      !selectedCreateProjectManagerId
    ) {
      return;
    }

    try {
      const createdTeam = await createTeamMutation.mutateAsync({
        name: trimmedName,
        description: trimmedDescription || null,
        project_manager_id: Number(selectedCreateProjectManagerId),
      });

      setIsAddingCreateTeamMembers(true);

      const failedMembers: string[] = [];

      for (const user of selectedCreateTeamMembers) {
        try {
          await addMemberMutation.mutateAsync({
            teamId: createdTeam.id,
            data: {
              user_id: user.id,
            },
          });
        } catch (memberError) {
          console.error(
            `Unable to add ${user.full_name} to the new team:`,
            memberError,
          );

          failedMembers.push(user.full_name);
        }
      }

      setIsAddingCreateTeamMembers(false);

      setIsCreateDialogOpen(false);
      resetCreateTeamForm();
      addMemberMutation.reset();

      if (failedMembers.length > 0) {
        window.alert(
          `The team "${createdTeam.name}" was created successfully, but the following members could not be added:\n\n${failedMembers.join("\n")}\n\nYou can add them later from the team's Add Member option.`,
        );
      }
    } catch (error) {
      console.error("Unable to create team:", error);
      setIsAddingCreateTeamMembers(false);
    }
  };

  const closeCreateDialog = () => {
    if (createTeamMutation.isPending || isAddingCreateTeamMembers) {
      return;
    }

    setIsCreateDialogOpen(false);
    resetCreateTeamForm();
  };

  const toggleCreateTeamMember = (userId: number) => {
    setSelectedCreateMemberIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  };

  // --------------------------------------------------
  // EDIT TEAM
  // --------------------------------------------------

  const openEditDialog = (team: Team) => {
    if (!canManageTeam || selectedTeamId !== team.id) return;

    updateTeamMutation.reset();
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamDescription(team.description || "");
    setSelectedEditProjectManagerId(
      team.project_manager_id !== null ? String(team.project_manager_id) : "",
    );
    setIsEditDialogOpen(true);
  };

  const closeEditDialog = () => {
    if (updateTeamMutation.isPending) return;

    setIsEditDialogOpen(false);
    setEditingTeam(null);
    setTeamName("");
    setTeamDescription("");
    setSelectedEditProjectManagerId("");
    updateTeamMutation.reset();
  };

  const handleUpdateTeam = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!editingTeam || !canManageTeam) return;

    const trimmedName = teamName.trim();
    const trimmedDescription = teamDescription.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) return;

    try {
      await updateTeamMutation.mutateAsync({
        teamId: editingTeam.id,
        data: {
          name: trimmedName,
          description: trimmedDescription || null,
          ...(isAdmin && {
            project_manager_id: selectedEditProjectManagerId
              ? Number(selectedEditProjectManagerId)
              : null,
          }),
        },
      });

      setIsEditDialogOpen(false);
      setEditingTeam(null);
      setTeamName("");
      setTeamDescription("");
      setSelectedEditProjectManagerId("");
      updateTeamMutation.reset();
    } catch (error) {
      console.error("Unable to update team:", error);
    }
  };

  // --------------------------------------------------
  // ARCHIVE TEAM
  // --------------------------------------------------

  const handleArchiveTeam = async (team: Team) => {
    if (!canManageTeam || selectedTeamId !== team.id) return;

    const confirmed = window.confirm(
      `Are you sure you want to archive "${team.name}"?\n\nThe team will disappear from the active directory. Its historical records will be preserved.`,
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
          : "Something went wrong while archiving the team.",
      );
    }
  };

  // --------------------------------------------------
  // ADD TEAM MEMBER
  // --------------------------------------------------

  const openAddMemberDialog = () => {
    if (!canManageTeam || selectedTeamId === null) return;

    addMemberMutation.reset();
    setSelectedUserId("");
    setIsMemberComboboxOpen(false);
    setIsAddMemberDialogOpen(true);
  };

  const closeAddMemberDialog = () => {
    if (addMemberMutation.isPending) return;

    setIsAddMemberDialogOpen(false);
    setSelectedUserId("");
    setIsMemberComboboxOpen(false);
    addMemberMutation.reset();
  };

  const handleAddMember = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canManageTeam || !selectedTeamId || !selectedUserId) return;

    try {
      await addMemberMutation.mutateAsync({
        teamId: selectedTeamId,
        data: {
          user_id: Number(selectedUserId),
        },
      });

      setIsAddMemberDialogOpen(false);
      setSelectedUserId("");
      setIsMemberComboboxOpen(false);
      addMemberMutation.reset();
    } catch (error) {
      console.error("Unable to add team member:", error);
    }
  };

  // --------------------------------------------------
  // REMOVE TEAM MEMBER
  // --------------------------------------------------

  const handleRemoveMember = async (userId: number, userName: string) => {
    if (!canManageTeam || !selectedTeamId) return;

    const confirmed = window.confirm(
      `Are you sure you want to remove ${userName} from this team? Their historical work will be preserved.`,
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
          : "Something went wrong while removing the member.",
      );
    }
  };

  // --------------------------------------------------
  // ASSIGN TEAM LEAD
  // --------------------------------------------------

  const handleAssignTeamLead = async (userId: number, userName: string) => {
    if (!canManageTeam || !selectedTeamId) return;

    const confirmed = window.confirm(
      `Are you sure you want to assign ${userName} as the team lead? The current team lead, if any, will be replaced.`,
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
          : "Something went wrong while assigning the team lead.",
      );
    }
  };

  // --------------------------------------------------
  // GRANT TEAM PERMISSION (ADMIN ONLY)
  // --------------------------------------------------

  const handleGrantPermission = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!isAdmin || !selectedTeamId || !permissionUserId) return;

    try {
      await grantPermissionMutation.mutateAsync({
        teamId: selectedTeamId,
        data: {
          user_id: Number(permissionUserId),
          permission: permissionLevel,
        },
      });

      setPermissionUserId("");
      setPermissionLevel("view");
      grantPermissionMutation.reset();
    } catch (error) {
      console.error("Unable to grant team permission:", error);
    }
  };

  // --------------------------------------------------
  // UPDATE TEAM PERMISSION (ADMIN ONLY)
  // --------------------------------------------------

  const handleUpdatePermission = async (
    userId: number,
    permission: "view" | "manage",
  ) => {
    if (!isAdmin || !selectedTeamId) return;

    try {
      await updatePermissionMutation.mutateAsync({
        teamId: selectedTeamId,
        userId,
        data: { permission },
      });
    } catch (error) {
      console.error("Unable to update team permission:", error);

      window.alert(
        isAxiosError(error)
          ? error.response?.data?.detail || "Unable to update this permission."
          : "Something went wrong while updating the permission.",
      );
    }
  };

  // --------------------------------------------------
  // REVOKE TEAM PERMISSION (ADMIN ONLY)
  // --------------------------------------------------

  const handleRevokePermission = async (userId: number, userName: string) => {
    if (!isAdmin || !selectedTeamId) return;

    const confirmed = window.confirm(
      `Are you sure you want to revoke team access for ${userName}?`,
    );

    if (!confirmed) return;

    try {
      await revokePermissionMutation.mutateAsync({
        teamId: selectedTeamId,
        userId,
      });
    } catch (error) {
      console.error("Unable to revoke team permission:", error);

      window.alert(
        isAxiosError(error)
          ? error.response?.data?.detail || "Unable to revoke this permission."
          : "Something went wrong while revoking the permission.",
      );
    }
  };

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-32 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
      </div>
    );
  }

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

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
                You don&apos;t have permission to view team information. Contact
                your administrator if you need access.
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

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  const filteredTeams = teams.filter((team) => {
    if (onlyJoined && !team.is_member) return false;
    if (teamSearch.trim()) {
      const q = teamSearch.trim().toLowerCase();
      return (
        team.name.toLowerCase().includes(q) ||
        (team.team_lead_name ?? "").toLowerCase().includes(q) ||
        (team.project_manager_name ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  function getTeamIdentifier(team: Team): string {
    const words = team.name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 1) {
      return words[0].slice(0, 10).toUpperCase();
    }
    if (words[0].length <= 4) {
      return words[0].toUpperCase();
    }
    const initials = words.map((w) => w[0]).join("").toUpperCase();
    return initials.length >= 2 ? initials.slice(0, 6) : `TM-${team.id}`;
  }

  function getMemberTone(userId: number): string {
    const tones = [
      "bg-lime-400 text-lime-950",
      "bg-emerald-400 text-emerald-950",
      "bg-sky-400 text-sky-950",
      "bg-violet-400 text-violet-950",
      "bg-rose-400 text-rose-950",
      "bg-amber-400 text-amber-950",
    ];
    return tones[Math.abs(userId) % tones.length];
  }

  function getTeamIconTone(teamId: number): string {
    const tones = [
      "bg-rose-50 text-rose-600 border-rose-200/70",
      "bg-sky-50 text-sky-600 border-sky-200/70",
      "bg-amber-50 text-amber-600 border-amber-200/70",
      "bg-emerald-50 text-emerald-600 border-emerald-200/70",
      "bg-violet-50 text-violet-600 border-violet-200/70",
      "bg-indigo-50 text-indigo-600 border-indigo-200/70",
    ];
    return tones[Math.abs(teamId) % tones.length];
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* Square / Linear Directory Header */}
      <section className="rounded-xl border border-gray-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <UsersRound className="h-4 w-4 text-gray-500" />
            <h1 className="text-base font-semibold tracking-tight text-gray-900">
              Teams
            </h1>
            <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-semibold text-gray-600">
              {filteredTeams.length}
            </span>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                resetCreateTeamForm();
                setIsCreateDialogOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 shadow-2xs transition hover:border-[#14532D]/40 hover:bg-green-50 hover:text-[#14532D]"
            >
              <Plus size={14} />
              Add team
            </button>
          )}
        </div>

        {/* Sub-toolbar: Filter & Display */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Popover>
              <PopoverTrigger
                type="button"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  onlyJoined || teamSearch.trim()
                    ? "border-[#14532D]/40 bg-green-50 text-[#14532D]"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                <SlidersHorizontal size={12} />
                Filter
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-64 border border-gray-200 bg-white p-3 shadow-lg"
              >
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-semibold text-gray-500">
                      Search teams
                    </label>
                    <div className="relative mt-1">
                      <Search
                        size={12}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        type="text"
                        value={teamSearch}
                        onChange={(e) => setTeamSearch(e.target.value)}
                        placeholder="Team, PM, or lead..."
                        className="w-full rounded-md border border-gray-200 py-1.5 pl-7 pr-2 text-xs outline-none focus:border-[#14532D]"
                      />
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-md px-1 py-1 text-xs text-gray-700 hover:bg-gray-50">
                    <span>Only teams I joined</span>
                    <input
                      type="checkbox"
                      checked={onlyJoined}
                      onChange={(e) => setOnlyJoined(e.target.checked)}
                      className="rounded border-gray-300 text-[#14532D]"
                    />
                  </label>
                  {(onlyJoined || teamSearch) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOnlyJoined(false);
                        setTeamSearch("");
                      }}
                      className="w-full rounded-md border border-gray-200 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {teamSearch && (
              <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">
                “{teamSearch}”
                <button
                  type="button"
                  onClick={() => setTeamSearch("")}
                  aria-label="Clear team search"
                >
                  <X size={11} />
                </button>
              </span>
            )}
          </div>

          <Popover>
            <PopoverTrigger
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              <Columns3 size={12} />
              Display
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-52 border border-gray-200 bg-white p-2.5 shadow-lg"
            >
              <p className="mb-2 text-[11px] font-semibold text-gray-500">
                Visible columns &amp; details
              </p>
              <div className="space-y-1.5 text-xs text-gray-700">
                <label className="flex cursor-pointer items-center justify-between rounded px-1 py-1 hover:bg-gray-50">
                  <span>Identifier</span>
                  <input
                    type="checkbox"
                    checked={showIdentifierCol}
                    onChange={(e) => setShowIdentifierCol(e.target.checked)}
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded px-1 py-1 hover:bg-gray-50">
                  <span>Projects count</span>
                  <input
                    type="checkbox"
                    checked={showProjectsCol}
                    onChange={(e) => setShowProjectsCol(e.target.checked)}
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded px-1 py-1 hover:bg-gray-50">
                  <span>Show PM / Lead subtitle</span>
                  <input
                    type="checkbox"
                    checked={showSubMeta}
                    onChange={(e) => setShowSubMeta(e.target.checked)}
                  />
                </label>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Column Headers */}
        {filteredTeams.length > 0 && (
          <div className="hidden grid-cols-12 items-center gap-3 border-b border-gray-100 bg-gray-50/50 px-5 py-2 text-[11px] font-medium text-gray-500 md:grid">
            <div className="col-span-4">Name</div>
            <div className="col-span-2">Membership</div>
            {showIdentifierCol && <div className="col-span-2">Identifier</div>}
            <div className={showProjectsCol ? "col-span-2" : "col-span-4"}>
              Members
            </div>
            {showProjectsCol && <div className="col-span-2">Projects</div>}
          </div>
        )}

        {filteredTeams.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UsersRound className="mx-auto h-10 w-10 text-gray-300" />
            <h3 className="mt-3 text-sm font-semibold text-gray-900">
              No teams found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              There are no teams matching your current filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredTeams.map((team) => {
              const isSelected = selectedTeamId === team.id;
              const previewMembers = team.members_preview ?? [];
              const visibleAvatars = previewMembers.slice(0, 3);
              const extraCount = Math.max(0, previewMembers.length - 3);
              const identifier = getTeamIdentifier(team);

              return (
                <div key={team.id}>
                  <div
                    onClick={() =>
                      setSelectedTeamId(isSelected ? null : team.id)
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedTeamId(isSelected ? null : team.id);
                      }
                    }}
                    aria-expanded={isSelected}
                    className={`grid cursor-pointer grid-cols-1 items-center gap-3 px-5 py-2.5 transition-colors hover:bg-gray-50/90 md:grid-cols-12 ${
                      isSelected ? "bg-green-50/40" : ""
                    }`}
                  >
                    {/* Name */}
                    <div className="col-span-4 flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${getTeamIconTone(
                          team.id,
                        )}`}
                      >
                        <UsersRound size={13} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-medium text-gray-900">
                            {team.name}
                          </span>
                          {isSelected ? (
                            <ChevronUp
                              size={13}
                              className="shrink-0 text-gray-400"
                            />
                          ) : (
                            <ChevronDown
                              size={13}
                              className="shrink-0 text-gray-300"
                            />
                          )}
                        </div>
                        {showSubMeta && (
                          <p className="truncate text-[11px] text-gray-500">
                            PM:{" "}
                            {team.project_manager_name ||
                              availableUsers.find(
                                (u) => u.id === team.project_manager_id,
                              )?.full_name ||
                              "Unassigned"}
                            {team.team_lead_name
                              ? ` · Lead: ${team.team_lead_name}`
                              : ""}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Membership */}
                    <div className="col-span-2 flex items-center">
                      {team.is_member ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                          <Check size={11} />
                          Joined
                        </span>
                      ) : (
                        <span className="text-[11px] text-gray-400">—</span>
                      )}
                    </div>

                    {/* Identifier */}
                    {showIdentifierCol && (
                      <div className="col-span-2">
                        <span className="font-mono text-[11.5px] font-medium uppercase tracking-wide text-gray-500">
                          {identifier}
                        </span>
                      </div>
                    )}

                    {/* Members overlapping avatars + dark hover tooltip */}
                    <div
                      className={`${
                        showProjectsCol ? "col-span-2" : "col-span-4"
                      } relative flex items-center`}
                    >
                      {previewMembers.length === 0 ? (
                        <span className="text-[11px] text-gray-400">
                          No members
                        </span>
                      ) : (
                        <div className="group relative inline-flex items-center">
                          <div className="flex items-center -space-x-1.5">
                            {visibleAvatars.map((m) => (
                              <span
                                key={m.user_id}
                                className={`flex h-5 w-5 items-center justify-center rounded-full border border-white text-[9px] font-bold shadow-2xs ${getMemberTone(
                                  m.user_id,
                                )}`}
                              >
                                {m.full_name
                                  .split(" ")
                                  .filter(Boolean)
                                  .map((p) => p[0])
                                  .slice(0, 2)
                                  .join("")
                                  .toUpperCase()}
                              </span>
                            ))}
                            {extraCount > 0 && (
                              <span className="ml-2 text-[11px] font-semibold text-gray-500">
                                +{extraCount}
                              </span>
                            )}
                          </div>

                          {/* Dark Hover Tooltip matching Square / Linear Teams UI */}
                          <div className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-max max-w-xs rounded-lg bg-neutral-950 px-3 py-2 text-left text-[11px] text-white shadow-xl group-hover:block">
                            <div className="space-y-1">
                              {previewMembers.slice(0, 8).map((m) => (
                                <div
                                  key={m.user_id}
                                  className="flex items-center gap-2 whitespace-nowrap"
                                >
                                  <span
                                    className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${getMemberTone(
                                      m.user_id,
                                    )}`}
                                  />
                                  <span className="font-semibold text-white">
                                    {m.full_name}
                                  </span>
                                  <span className="text-neutral-400">
                                    - {m.email} ({m.role})
                                  </span>
                                </div>
                              ))}
                              {previewMembers.length > 8 && (
                                <p className="pt-0.5 text-[10px] text-neutral-400">
                                  +{previewMembers.length - 8} more member(s)
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Projects count */}
                    {showProjectsCol && (
                      <div className="col-span-2 flex items-center gap-1.5 text-xs font-medium text-gray-600">
                        <Box size={13} className="text-gray-400" />
                        <span>{team.project_count ?? 0}</span>
                      </div>
                    )}
                  </div>

                  {isSelected && (
                    <div className="border-t border-gray-100 bg-gray-50/70 px-6 py-5">
                      {/* Selected team management actions */}
                      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-gray-900">
                            {team.name}
                          </h4>
                          <p className="mt-1 text-xs text-gray-500">
                            {myPermissionLoading
                              ? "Checking your team access..."
                              : isAdmin
                                ? "Administrator access"
                                : myTeamPermission?.permission === "manage"
                                  ? "You have manage access to this team"
                                  : "You have view access to this team"}
                          </p>
                        </div>

                        {canManageTeam && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDialog(team)}
                              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:border-green-200 hover:bg-green-50 hover:text-[#14532D]"
                            >
                              <Pencil size={14} />
                              Edit Team
                            </button>

                            <button
                              type="button"
                              onClick={() => handleArchiveTeam(team)}
                              disabled={archiveTeamMutation.isPending}
                              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {archiveTeamMutation.isPending ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Archive size={14} />
                              )}
                              {archiveTeamMutation.isPending
                                ? "Archiving..."
                                : "Archive"}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Team Members */}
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

                          {canManageTeam && (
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

                                {canManageTeam && !member.is_team_lead && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAssignTeamLead(
                                        member.user_id,
                                        member.user_name,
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

                                {canManageTeam && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveMember(
                                        member.user_id,
                                        member.user_name,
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

                      {/* Admin-only Team Access Permissions */}
                      {isAdmin && (
                        <div className="mt-7 border-t border-gray-200 pt-6">
                          <div className="mb-4 flex items-start gap-3">
                            <div className="rounded-lg bg-purple-50 p-2">
                              <ShieldCheck className="h-5 w-5 text-purple-700" />
                            </div>

                            <div>
                              <h4 className="text-sm font-semibold text-gray-900">
                                Access Permissions
                              </h4>
                              <p className="mt-1 text-xs text-gray-500">
                                Control which Project Managers can view or
                                manage this team.
                              </p>
                            </div>
                          </div>

                          {/* Existing permissions */}
                          <div className="space-y-3">
                            {permissionsLoading ? (
                              <div className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-500">
                                <Loader2 size={16} className="animate-spin" />
                                Loading team permissions...
                              </div>
                            ) : permissionsError ? (
                              <div
                                role="alert"
                                className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                              >
                                {isAxiosError(permissionsErrorData)
                                  ? permissionsErrorData.response?.data
                                      ?.detail ||
                                    "Unable to load team permissions."
                                  : "Unable to load team permissions."}
                              </div>
                            ) : teamPermissions.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-gray-300 bg-white p-5 text-center">
                                <KeyRound className="mx-auto h-6 w-6 text-gray-400" />
                                <p className="mt-2 text-sm font-medium text-gray-700">
                                  No Project Managers have access
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  Grant access below to authorize a Project
                                  Manager for this team.
                                </p>
                              </div>
                            ) : (
                              teamPermissions.map((permission) => {
                                const manager = availableUsers.find(
                                  (user) => user.id === permission.user_id,
                                );

                                const managerName =
                                  manager?.full_name ||
                                  `Project Manager #${permission.user_id}`;

                                return (
                                  <div
                                    key={permission.id}
                                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4"
                                  >
                                    <div className="flex min-w-0 items-center gap-3">
                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-50">
                                        <UserRound className="h-4 w-4 text-purple-700" />
                                      </div>

                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-gray-900">
                                          {managerName}
                                        </p>
                                        <p className="truncate text-xs text-gray-500">
                                          {manager?.email ||
                                            `User ID: ${permission.user_id}`}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                      <select
                                        aria-label={`Permission for ${managerName}`}
                                        value={permission.permission}
                                        onChange={(event) =>
                                          handleUpdatePermission(
                                            permission.user_id,
                                            event.target.value as
                                              | "view"
                                              | "manage",
                                          )
                                        }
                                        disabled={
                                          updatePermissionMutation.isPending
                                        }
                                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none focus:border-[#14532D] disabled:opacity-50"
                                      >
                                        <option value="view">
                                          View access
                                        </option>
                                        <option value="manage">
                                          Manage access
                                        </option>
                                      </select>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRevokePermission(
                                            permission.user_id,
                                            managerName,
                                          )
                                        }
                                        disabled={
                                          revokePermissionMutation.isPending
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                      >
                                        {revokePermissionMutation.isPending ? (
                                          <Loader2
                                            size={14}
                                            className="animate-spin"
                                          />
                                        ) : (
                                          <Trash2 size={14} />
                                        )}
                                        Revoke
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          {/* Grant new permission */}
                          <div className="mt-5 rounded-lg border border-gray-200 bg-white p-4">
                            <h5 className="text-sm font-semibold text-gray-900">
                              Grant Team Access
                            </h5>
                            <p className="mt-1 text-xs text-gray-500">
                              Select an active Project Manager and choose their
                              permission level.
                            </p>

                            <form
                              onSubmit={handleGrantPermission}
                              className="mt-4 space-y-4"
                            >
                              <div>
                                <label
                                  htmlFor={`permission-manager-${team.id}`}
                                  className="mb-2 block text-xs font-medium text-gray-700"
                                >
                                  Project Manager
                                </label>

                                {usersLoading ? (
                                  <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-500">
                                    <Loader2
                                      size={15}
                                      className="animate-spin"
                                    />
                                    Loading Project Managers...
                                  </div>
                                ) : usersError ? (
                                  <div
                                    role="alert"
                                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                                  >
                                    Unable to load workspace users.
                                  </div>
                                ) : eligibleProjectManagers.length === 0 ? (
                                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-gray-500">
                                    No eligible active Project Managers
                                    available. All active Project Managers may
                                    already have access.
                                  </div>
                                ) : (
                                  <select
                                    id={`permission-manager-${team.id}`}
                                    required
                                    value={permissionUserId}
                                    onChange={(event) =>
                                      setPermissionUserId(event.target.value)
                                    }
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                                  >
                                    <option value="" disabled>
                                      Select a Project Manager
                                    </option>
                                    {eligibleProjectManagers.map((user) => (
                                      <option key={user.id} value={user.id}>
                                        {user.full_name} ({user.email})
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>

                              <div>
                                <label
                                  htmlFor={`permission-level-${team.id}`}
                                  className="mb-2 block text-xs font-medium text-gray-700"
                                >
                                  Permission Level
                                </label>

                                <select
                                  id={`permission-level-${team.id}`}
                                  value={permissionLevel}
                                  onChange={(event) =>
                                    setPermissionLevel(
                                      event.target.value as "view" | "manage",
                                    )
                                  }
                                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                                >
                                  <option value="view">
                                    View — Can view team and members
                                  </option>
                                  <option value="manage">
                                    Manage — Can view and manage team
                                  </option>
                                </select>
                              </div>

                              <div className="rounded-lg bg-gray-50 p-3">
                                <p className="text-xs font-medium text-gray-700">
                                  Permission explanation
                                </p>
                                <p className="mt-1 text-xs leading-5 text-gray-500">
                                  {permissionLevel === "view"
                                    ? "The Project Manager can view this team and its members but cannot make changes."
                                    : "The Project Manager can view this team, add or remove members, assign a team lead, and manage team details."}
                                </p>
                              </div>

                              {grantPermissionMutation.isError && (
                                <div
                                  role="alert"
                                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                                >
                                  {isAxiosError(grantPermissionMutation.error)
                                    ? grantPermissionMutation.error.response
                                        ?.data?.detail ||
                                      "Unable to grant team access."
                                    : "Something went wrong while granting access."}
                                </div>
                              )}

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  disabled={
                                    grantPermissionMutation.isPending ||
                                    usersLoading ||
                                    usersError ||
                                    !permissionUserId ||
                                    eligibleProjectManagers.length === 0
                                  }
                                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {grantPermissionMutation.isPending ? (
                                    <Loader2
                                      size={15}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Plus size={15} />
                                  )}
                                  {grantPermissionMutation.isPending
                                    ? "Granting Access..."
                                    : "Grant Access"}
                                </button>
                              </div>
                            </form>
                          </div>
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

      {/* CREATE TEAM DIALOG */}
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
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 md:p-8 shadow-xl"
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
                  Add a new team, assign its Project Manager, and select initial
                  members.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateDialog}
                disabled={
                  createTeamMutation.isPending || isAddingCreateTeamMembers
                }
                aria-label="Close dialog"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="mt-6 space-y-5">
              {/* Team Name and Designated Project Manager */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                    disabled={isAddingCreateTeamMembers}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                  />

                  <p className="mt-1.5 text-xs text-gray-400">
                    Enter a name between 2 and 100 characters.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="create-team-project-manager"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Designated Project Manager{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  {usersLoading ? (
                    <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm text-gray-500">
                      <Loader2 size={16} className="animate-spin" />
                      Loading Project Managers...
                    </div>
                  ) : usersError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700"
                    >
                      Unable to load workspace users. Please try again.
                    </div>
                  ) : activeProjectManagers.length === 0 ? (
                    <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-3 text-sm text-orange-700">
                      No active Project Managers are available. Create or
                      activate a Project Manager before creating a team.
                    </div>
                  ) : (
                    <select
                      id="create-team-project-manager"
                      required
                      value={selectedCreateProjectManagerId}
                      onChange={(event) =>
                        setSelectedCreateProjectManagerId(event.target.value)
                      }
                      disabled={isAddingCreateTeamMembers}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10 disabled:opacity-50"
                    >
                      <option value="" disabled>
                        Select the designated Project Manager
                      </option>

                      {activeProjectManagers.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.full_name} ({user.email})
                        </option>
                      ))}
                    </select>
                  )}

                  <p className="mt-1.5 text-xs text-gray-400">
                    This Project Manager will be assigned to projects created
                    under this team by default. They do not need to be a team
                    member.
                  </p>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Description
                </label>

                <RichTextEditor
                  value={teamDescription}
                  onChange={setTeamDescription}
                  placeholder="Describe the team's responsibilities..."
                  disabled={isAddingCreateTeamMembers}
                  minHeightClass="min-h-[100px]"
                />
              </div>

              {/* Add Team Members */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">
                    Add Team Members
                  </label>
                  <span className="text-xs text-gray-400">Optional</span>
                </div>

                {usersLoading ? (
                  <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm text-gray-500">
                    <Loader2 size={16} className="animate-spin" />
                    Loading workspace users...
                  </div>
                ) : usersError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700"
                  >
                    Unable to load workspace users. Please try again.
                  </div>
                ) : eligibleCreateTeamMembers.length === 0 ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-gray-500">
                    No active Developers or Testers are available to add.
                  </div>
                ) : (
                  <>
                    <Popover
                      open={isCreateMemberComboboxOpen}
                      onOpenChange={setIsCreateMemberComboboxOpen}
                    >
                      <PopoverTrigger
                        type="button"
                        disabled={isAddingCreateTeamMembers}
                        aria-expanded={isCreateMemberComboboxOpen}
                        className="flex w-full items-center justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-left text-sm text-gray-700 outline-none transition hover:bg-gray-50 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span>Search and select team members...</span>
                        <ChevronDown
                          size={16}
                          className="shrink-0 text-gray-400"
                        />
                      </PopoverTrigger>

                      <PopoverContent
                        align="start"
                        side="bottom"
                        sideOffset={5}
                        className="w-(--anchor-width) max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-gray-200 bg-white p-0 shadow-lg"
                      >
                        <Command className="rounded-lg bg-white text-gray-900">
                          <div className="border-b border-gray-100 p-1">
                            <CommandInput placeholder="Search by name, email, or role..." />
                          </div>

                          <CommandList className="max-h-60 overflow-y-auto overscroll-contain p-1">
                            <CommandEmpty className="py-6 text-center text-sm text-gray-500">
                              No matching users found.
                            </CommandEmpty>

                            <CommandGroup heading="Available members">
                              {eligibleCreateTeamMembers.map((user) => {
                                const isSelected =
                                  selectedCreateMemberIds.includes(user.id);

                                return (
                                  <CommandItem
                                    key={user.id}
                                    value={`${user.full_name} ${user.email} ${user.role}`}
                                    onSelect={() =>
                                      toggleCreateTeamMember(user.id)
                                    }
                                    className="flex cursor-pointer items-center gap-3 px-3 py-2.5"
                                  >
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-50">
                                      <UserRound className="h-4 w-4 text-[#14532D]" />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-medium text-gray-900">
                                        {user.full_name}
                                      </p>
                                      <p className="truncate text-xs text-gray-500">
                                        {user.email}
                                      </p>
                                      <p className="mt-0.5 text-xs text-[#14532D]">
                                        {user.role}
                                      </p>
                                    </div>

                                    <Check
                                      size={16}
                                      className={`shrink-0 ${
                                        isSelected
                                          ? "text-[#14532D] opacity-100"
                                          : "opacity-0"
                                      }`}
                                    />
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>

                    {selectedCreateTeamMembers.length > 0 && (
                      <div className="mt-3">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-xs font-medium text-gray-600">
                            Selected Members
                          </p>
                          <span className="text-xs text-gray-500">
                            {selectedCreateTeamMembers.length} selected
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {selectedCreateTeamMembers.map((user) => (
                            <span
                              key={user.id}
                              className="inline-flex max-w-full items-center gap-2 rounded-full border border-green-200 bg-green-50 py-1 pl-3 pr-1.5 text-xs font-medium text-green-800"
                            >
                              <span className="max-w-[180px] truncate">
                                {user.full_name}
                              </span>

                              <button
                                type="button"
                                disabled={isAddingCreateTeamMembers}
                                onClick={() => toggleCreateTeamMember(user.id)}
                                aria-label={`Remove ${user.full_name} from selection`}
                                className="rounded-full p-1 transition hover:bg-green-200 disabled:opacity-50"
                              >
                                <X size={12} />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <p className="mt-2 text-xs text-gray-400">
                  Only active Developers and Testers are shown.
                </p>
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

              {isAddingCreateTeamMembers && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-800"
                >
                  <Loader2 size={16} className="animate-spin" />
                  Creating team and adding selected members...
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={closeCreateDialog}
                  disabled={
                    createTeamMutation.isPending || isAddingCreateTeamMembers
                  }
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    createTeamMutation.isPending ||
                    isAddingCreateTeamMembers ||
                    teamName.trim().length < 2 ||
                    teamName.trim().length > 100 ||
                    usersLoading ||
                    usersError ||
                    !selectedCreateProjectManagerId ||
                    activeProjectManagers.length === 0
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {(createTeamMutation.isPending ||
                    isAddingCreateTeamMembers) && (
                    <Loader2 size={16} className="animate-spin" />
                  )}

                  {createTeamMutation.isPending
                    ? "Creating Team..."
                    : isAddingCreateTeamMembers
                      ? "Adding Members..."
                      : "Create Team"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT TEAM DIALOG */}
      {isEditDialogOpen &&
        canManageTeam &&
        editingTeam &&
        selectedTeamId === editingTeam.id && (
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
                    Update the team&apos;s name, description, or designated
                    Project Manager.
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
                </div>

                {isAdmin && (
                  <div>
                    <label
                      htmlFor="edit-team-project-manager"
                      className="mb-2 block text-sm font-medium text-gray-700"
                    >
                      Designated Project Manager
                    </label>

                    {usersLoading ? (
                      <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm text-gray-500">
                        <Loader2 size={16} className="animate-spin" />
                        Loading Project Managers...
                      </div>
                    ) : usersError ? (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700"
                      >
                        Unable to load workspace users.
                      </div>
                    ) : (
                      <select
                        id="edit-team-project-manager"
                        value={selectedEditProjectManagerId}
                        onChange={(event) =>
                          setSelectedEditProjectManagerId(event.target.value)
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10"
                      >
                        <option value="">No designated Project Manager</option>

                        {activeProjectManagers.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.full_name} ({user.email})
                          </option>
                        ))}
                      </select>
                    )}

                    <p className="mt-1.5 text-xs text-gray-400">
                      Only Admins can change this assignment. Clearing it will
                      prevent new projects from being created under this team
                      until another Project Manager is assigned.
                    </p>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Description
                  </label>

                  <RichTextEditor
                    value={teamDescription}
                    onChange={setTeamDescription}
                    placeholder="Describe the team's responsibilities..."
                    minHeightClass="min-h-[110px]"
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
                      teamName.trim().length < 2 ||
                      teamName.trim().length > 100 ||
                      (isAdmin && usersLoading) ||
                      (isAdmin && usersError)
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

      {/* ADD TEAM MEMBER DIALOG */}
      {isAddMemberDialogOpen && canManageTeam && selectedTeamId !== null && (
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

                {eligibleUsersLoading ? (
                  <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm text-gray-500">
                    <Loader2 size={16} className="animate-spin" />
                    Loading eligible users...
                  </div>
                ) : eligibleUsersError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700"
                  >
                    Unable to load eligible users. Please close and try again.
                  </div>
                ) : eligibleUsers.length === 0 ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-gray-500">
                    No eligible active users available to add.
                  </div>
                ) : (
                  <Popover
                    open={isMemberComboboxOpen}
                    onOpenChange={setIsMemberComboboxOpen}
                  >
                    <PopoverTrigger
                      id="team-member"
                      type="button"
                      disabled={addMemberMutation.isPending}
                      aria-expanded={isMemberComboboxOpen}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-left text-sm text-gray-900 outline-none transition hover:bg-gray-50 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/10 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span
                        className={
                          selectedEligibleUser
                            ? "min-w-0 truncate"
                            : "text-gray-400"
                        }
                      >
                        {selectedEligibleUser
                          ? `${selectedEligibleUser.full_name} (${selectedEligibleUser.email})`
                          : "Search and select a team member..."}
                      </span>

                      <ChevronDown
                        size={16}
                        className="shrink-0 text-gray-400"
                      />
                    </PopoverTrigger>

                    <PopoverContent
                      align="start"
                      side="bottom"
                      sideOffset={5}
                      className="flex w-(--anchor-width) max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-gray-200 bg-white p-0 shadow-lg"
                    >
                      <Command className="flex flex-col rounded-lg bg-white text-gray-900">
                        <div className="shrink-0 border-b border-gray-100 p-1">
                          <CommandInput placeholder="Search by name, email, or role..." />
                        </div>

                        <CommandList className="max-h-60 overflow-y-auto overscroll-contain p-1">
                          <CommandEmpty className="py-6 text-center text-sm text-gray-500">
                            No matching users found.
                          </CommandEmpty>

                          <CommandGroup heading="Eligible users">
                            {eligibleUsers.map((user) => (
                              <CommandItem
                                key={user.id}
                                value={`${user.full_name} ${user.email} ${user.role}`}
                                onSelect={() => {
                                  setSelectedUserId(String(user.id));
                                  setIsMemberComboboxOpen(false);
                                }}
                                className="flex cursor-pointer items-center gap-3 px-3 py-3"
                              >
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-50">
                                  <UserRound className="h-4 w-4 text-[#14532D]" />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-gray-900">
                                    {user.full_name}
                                  </p>
                                  <p className="truncate text-xs text-gray-500">
                                    {user.email}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#14532D]">
                                    {user.role}
                                  </p>
                                </div>

                                <Check
                                  size={16}
                                  className={`shrink-0 ${
                                    selectedUserId === String(user.id)
                                      ? "text-[#14532D] opacity-100"
                                      : "opacity-0"
                                  }`}
                                />
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}

                <p className="mt-1.5 text-xs text-gray-400">
                  Only active Developers and Testers not already in this team
                  are shown.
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
                    eligibleUsersLoading ||
                    eligibleUsersError ||
                    !selectedUserId ||
                    eligibleUsers.length === 0
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {addMemberMutation.isPending && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {addMemberMutation.isPending ? "Adding..." : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
