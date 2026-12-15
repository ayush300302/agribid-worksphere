"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ticketsApi,
  type TicketCreate,
  type TicketUpdate,
} from "@/lib/api/tickets";
import {
  ticketCommentsApi,
  type TicketCommentCreate,
  type TicketCommentUpdate,
} from "@/lib/api/ticket-comments";
import { ticketAttachmentsApi } from "@/lib/api/ticket-attachments";
import {
  TICKETS_QUERY_KEY,
  TICKET_LABELS_QUERY_KEY,
  ticketDetailQueryKey,
  ticketStatusHistoryQueryKey,
  ticketAssignmentHistoryQueryKey,
  ticketCommentsQueryKey,
  ticketAttachmentsQueryKey,
} from "./use-tickets";

function invalidateTicketQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  ticketId: number,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ticketDetailQueryKey(ticketId) }),
    queryClient.invalidateQueries({
      queryKey: ticketStatusHistoryQueryKey(ticketId),
    }),
    queryClient.invalidateQueries({
      queryKey: ticketAssignmentHistoryQueryKey(ticketId),
    }),
    queryClient.invalidateQueries({
      queryKey: ["ticket-activities", ticketId],
    }),
  ]);
}

export function useCreateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TicketCreate) => ticketsApi.createTicket(data),
    onSuccess: async (ticket) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: TICKET_LABELS_QUERY_KEY }),
      ]);
      toast.success(`Ticket ${ticket.ticket_key} created successfully.`);
    },
  });
}

export function useUpdateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      ticketId,
      data,
    }: {
      ticketId: number;
      data: TicketUpdate;
    }) => ticketsApi.updateTicket(ticketId, data),
    onSuccess: async (ticket) => {
      await Promise.all([
        invalidateTicketQueries(queryClient, ticket.id),
        queryClient.invalidateQueries({ queryKey: TICKET_LABELS_QUERY_KEY }),
      ]);
      toast.success(`Ticket ${ticket.ticket_key} updated.`);
    },
  });
}

export function useDeleteTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ticketId: number) => ticketsApi.deleteTicket(ticketId),
    onSuccess: async (res, ticketId) => {
      await invalidateTicketQueries(queryClient, ticketId);
      toast.success(`Ticket ${res.ticket_key} archived.`);
    },
  });
}

export function useRestoreTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ticketId: number) => ticketsApi.restoreTicket(ticketId),
    onSuccess: async (ticket) => {
      await invalidateTicketQueries(queryClient, ticket.id);
      toast.success(`Ticket ${ticket.ticket_key} restored.`);
    },
  });
}

export function useCreateTicketComment(ticketId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TicketCommentCreate) =>
      ticketCommentsApi.createComment(ticketId, data),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ticketCommentsQueryKey(ticketId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["ticket-activities", ticketId],
        }),
      ]);
      toast.success(
        variables.parent_comment_id ? "Reply posted." : "Comment posted.",
      );
    },
  });
}

export function useUpdateTicketComment(ticketId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      commentId,
      data,
    }: {
      commentId: number;
      data: TicketCommentUpdate;
    }) => ticketCommentsApi.updateComment(commentId, data),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ticketCommentsQueryKey(ticketId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["ticket-activities", ticketId],
        }),
      ]);
      toast.success("Comment updated.");
    },
  });
}

export function useDeleteTicketComment(ticketId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: number) =>
      ticketCommentsApi.deleteComment(commentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ticketCommentsQueryKey(ticketId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["ticket-activities", ticketId],
        }),
      ]);
      toast.success("Comment deleted.");
    },
  });
}

export function useUploadTicketAttachment(ticketId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) =>
      ticketAttachmentsApi.uploadAttachment(ticketId, file),
    onSuccess: async (attachment) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ticketAttachmentsQueryKey(ticketId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["ticket-activities", ticketId],
        }),
      ]);
      toast.success(`Attached "${attachment.filename}".`);
    },
  });
}

export function useDeleteTicketAttachment(ticketId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attachmentId: number) =>
      ticketAttachmentsApi.deleteAttachment(attachmentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ticketAttachmentsQueryKey(ticketId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["ticket-activities", ticketId],
        }),
      ]);
      toast.success("Attachment deleted.");
    },
  });
}
