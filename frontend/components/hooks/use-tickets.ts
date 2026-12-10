"use client";

import { useQuery } from "@tanstack/react-query";
import { ticketsApi, type TicketListParams } from "@/lib/api/tickets";
import { ticketCommentsApi } from "@/lib/api/ticket-comments";
import { ticketAttachmentsApi } from "@/lib/api/ticket-attachments";

export const TICKETS_QUERY_KEY = ["tickets"] as const;
export const TICKET_LABELS_QUERY_KEY = ["ticket-labels"] as const;

export const ticketDetailQueryKey = (ticketId: number) =>
  ["ticket", ticketId] as const;

export const ticketStatusHistoryQueryKey = (ticketId: number) =>
  ["ticket-status-history", ticketId] as const;

export const ticketAssignmentHistoryQueryKey = (ticketId: number) =>
  ["ticket-assignment-history", ticketId] as const;

export const ticketActivitiesQueryKey = (
  ticketId: number,
  page = 1,
  pageSize = 20,
) => ["ticket-activities", ticketId, page, pageSize] as const;

export const ticketCommentsQueryKey = (ticketId: number) =>
  ["ticket-comments", ticketId] as const;

export const ticketAttachmentsQueryKey = (ticketId: number) =>
  ["ticket-attachments", ticketId] as const;

export function useTicketLabels(enabled = true) {
  return useQuery({
    queryKey: TICKET_LABELS_QUERY_KEY,
    queryFn: ticketsApi.getLabels,
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useTickets(params: TicketListParams = {}, enabled = true) {
  return useQuery({
    queryKey: [...TICKETS_QUERY_KEY, params],
    queryFn: () => ticketsApi.getTickets(params),
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicket(ticketId: number, enabled = true) {
  return useQuery({
    queryKey: ticketDetailQueryKey(ticketId),
    queryFn: () => ticketsApi.getTicketById(ticketId),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicketStatusHistory(ticketId: number, enabled = true) {
  return useQuery({
    queryKey: ticketStatusHistoryQueryKey(ticketId),
    queryFn: () => ticketsApi.getStatusHistory(ticketId),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicketAssignmentHistory(ticketId: number, enabled = true) {
  return useQuery({
    queryKey: ticketAssignmentHistoryQueryKey(ticketId),
    queryFn: () => ticketsApi.getAssignmentHistory(ticketId),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicketActivities(
  ticketId: number,
  page = 1,
  pageSize = 20,
  enabled = true,
) {
  return useQuery({
    queryKey: ticketActivitiesQueryKey(ticketId, page, pageSize),
    queryFn: () => ticketsApi.getActivities(ticketId, page, pageSize),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicketComments(ticketId: number, enabled = true) {
  return useQuery({
    queryKey: ticketCommentsQueryKey(ticketId),
    queryFn: () => ticketCommentsApi.getComments(ticketId),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useTicketAttachments(ticketId: number, enabled = true) {
  return useQuery({
    queryKey: ticketAttachmentsQueryKey(ticketId),
    queryFn: () => ticketAttachmentsApi.getAttachments(ticketId),
    enabled: enabled && ticketId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}
