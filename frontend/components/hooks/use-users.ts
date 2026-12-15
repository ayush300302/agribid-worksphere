
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  usersApi,
  type UserCreate,
  type UserStatusUpdate,
  type UserRoleUpdate,
} from "@/lib/api/users";

export const USERS_QUERY_KEY = ["users"] as const;
export const PROJECT_MANAGERS_QUERY_KEY = ["project-managers"] as const;

// Get all users (Admin only)
export function useUsers(enabled = true) {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: usersApi.getUsers,
    enabled,
    staleTime: 60 * 1000,
    retry: 1,
  });
}

// Get active Project Managers (Admin and Project Manager)
export function useProjectManagers(enabled = true) {
  return useQuery({
    queryKey: PROJECT_MANAGERS_QUERY_KEY,
    queryFn: usersApi.getProjectManagers,
    enabled,
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UserCreate) => usersApi.createUser(data),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: PROJECT_MANAGERS_QUERY_KEY,
      });
      toast.success(`User "${user.full_name}" created.`);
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
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: PROJECT_MANAGERS_QUERY_KEY,
      });
      toast.success(
        user.is_active
          ? `User "${user.full_name}" activated.`
          : `User "${user.full_name}" deactivated.`,
      );
    },
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, data }: { userId: number; data: UserRoleUpdate }) =>
      usersApi.updateUserRole(userId, data),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: PROJECT_MANAGERS_QUERY_KEY,
      });
      toast.success(`Role updated for "${user.full_name}".`);
    },
  });
}
