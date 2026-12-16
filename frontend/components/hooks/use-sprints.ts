"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  sprintsApi,
  type SprintCompletePayload,
  type SprintCreate,
  type SprintStatus,
  type SprintUpdate,
} from "@/lib/api/sprints";
import { TICKETS_QUERY_KEY } from "./use-tickets";

export const SPRINTS_QUERY_KEY = ["sprints"] as const;

export function useSprints(
  params: { project_id?: number; status?: SprintStatus } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: [...SPRINTS_QUERY_KEY, params],
    queryFn: () => sprintsApi.getSprints(params),
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

async function invalidateSprintAndTickets(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: SPRINTS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
  ]);
}

export function useCreateSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SprintCreate) => sprintsApi.createSprint(data),
    onSuccess: async (sprint) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(`Sprint "${sprint.name}" created.`);
    },
  });
}

export function useUpdateSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sprintId,
      data,
    }: {
      sprintId: number;
      data: SprintUpdate;
    }) => sprintsApi.updateSprint(sprintId, data),
    onSuccess: async (sprint) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(`Sprint "${sprint.name}" updated.`);
    },
  });
}

export function useStartSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: number) => sprintsApi.startSprint(sprintId),
    onSuccess: async (sprint) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(`Sprint "${sprint.name}" started.`);
    },
  });
}

export function useCompleteSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sprintId,
      data,
    }: {
      sprintId: number;
      data: SprintCompletePayload;
    }) => sprintsApi.completeSprint(sprintId, data),
    onSuccess: async (sprint) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(`Sprint "${sprint.name}" completed.`);
    },
  });
}

export function useAddTicketsToSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sprintId,
      ticketIds,
    }: {
      sprintId: number;
      ticketIds: number[];
    }) => sprintsApi.addTickets(sprintId, ticketIds),
    onSuccess: async (sprint) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(`Added ticket(s) to "${sprint.name}".`);
    },
  });
}

export function useRemoveTicketFromSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sprintId,
      ticketId,
    }: {
      sprintId: number;
      ticketId: number;
    }) => sprintsApi.removeTicket(sprintId, ticketId),
    onSuccess: async () => {
      await invalidateSprintAndTickets(queryClient);
      toast.success("Ticket moved back to Backlog.");
    },
  });
}

export function useDeleteSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: number) => sprintsApi.deleteSprint(sprintId),
    onSuccess: async (res) => {
      await invalidateSprintAndTickets(queryClient);
      toast.success(res.message || "Sprint deleted.");
    },
  });
}
