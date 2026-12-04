
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  usersApi,
  type UserCreate,
  type UserStatusUpdate,
  type UserRoleUpdate,
} from "@/lib/api/users";

export const USERS_QUERY_KEY = ["users"] as const;

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: usersApi.getUsers,
    enabled,
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UserCreate) => usersApi.createUser(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: number;
      data: UserStatusUpdate;
    }) => usersApi.updateUserStatus(userId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: number;
      data: UserRoleUpdate;
    }) => usersApi.updateUserRole(userId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });
}
