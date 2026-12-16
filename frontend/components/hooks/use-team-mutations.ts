"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  teamsApi,
  type TeamCreate,
  type TeamUpdate,
  type TeamMemberCreate,
  type TeamLeadUpdate,
  type TeamPermissionCreate,
  type TeamPermissionUpdate,
} from "@/lib/api/teams";

import { TEAMS_QUERY_KEY } from "./use-teams";

// Create a team
export function useCreateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TeamCreate) => teamsApi.createTeam(data),

    onSuccess: async (team) => {
      await queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEY,
      });
      toast.success(`Team "${team.name}" created.`);
    },
  });
}

// Update a team
export function useUpdateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, data }: { teamId: number; data: TeamUpdate }) =>
      teamsApi.updateTeam(teamId, data),

    onSuccess: async (team, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "eligible-members"],
        }),
      ]);
      toast.success(`Team "${team.name}" updated.`);
    },
  });
}

// Add a team member
export function useAddTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      data,
    }: {
      teamId: number;
      data: TeamMemberCreate;
    }) => teamsApi.addTeamMember(teamId, data),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "eligible-members"],
        }),
      ]);
      toast.success("Member added to team.");
    },
  });
}

// Remove a team member
export function useRemoveTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: number; userId: number }) =>
      teamsApi.removeTeamMember(teamId, userId),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "eligible-members"],
        }),
      ]);
      toast.success("Member removed from team.");
    },
  });
}

// Assign a team lead
export function useAssignTeamLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, data }: { teamId: number; data: TeamLeadUpdate }) =>
      teamsApi.assignTeamLead(teamId, data),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "eligible-members"],
        }),
      ]);
      toast.success("Team lead updated.");
    },
  });
}

// Archive a team
export function useArchiveTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (teamId: number) => teamsApi.archiveTeam(teamId),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEY,
      });
      toast.success("Team archived.");
    },
  });
}

// Grant team permission
export function useGrantTeamPermission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      data,
    }: {
      teamId: number;
      data: TeamPermissionCreate;
    }) => teamsApi.grantTeamPermission(teamId, data),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["teams", variables.teamId, "permissions"],
      });
      toast.success("Team permission granted.");
    },
  });
}

// Update team permission
export function useUpdateTeamPermission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      userId,
      data,
    }: {
      teamId: number;
      userId: number;
      data: TeamPermissionUpdate;
    }) => teamsApi.updateTeamPermission(teamId, userId, data),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["teams", variables.teamId, "permissions"],
      });
      toast.success("Team permission updated.");
    },
  });
}

// Revoke team permission
export function useRevokeTeamPermission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: number; userId: number }) =>
      teamsApi.revokeTeamPermission(teamId, userId),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["teams", variables.teamId, "permissions"],
      });
      toast.success("Team permission revoked.");
    },
  });
}
