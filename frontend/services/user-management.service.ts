import { usersApi } from "@/lib/api/users";
import type {
  ExcelPreviewRow,
  UserCreate,
  UserRoleUpdate,
  UserUpdatePayload,
} from "@/types/user-management.types";

export const userManagementService = {
  getUsers: () => usersApi.getUsers(),
  getUserDetail: (userId: number) => usersApi.getUserDetail(userId),
  createUser: (data: UserCreate) => usersApi.createUser(data),
  updateUser: (userId: number, data: UserUpdatePayload) =>
    usersApi.updateUser(userId, data),
  resendInvite: (userId: number) => usersApi.resendInvite(userId),
  previewImportExcel: (file: File) => usersApi.previewImportExcel(file),
  confirmImportExcel: (rows: ExcelPreviewRow[], sendInvites = true) =>
    usersApi.confirmImportExcel(rows, sendInvites),
  exportUsersExcel: () => usersApi.exportUsersExcel(),
  updateStatus: (userId: number, isActive: boolean) =>
    usersApi.updateUserStatus(userId, { is_active: isActive }),
  updateRole: (userId: number, data: UserRoleUpdate) =>
    usersApi.updateUserRole(userId, data),
  acceptInvite: (token: string, newPassword: string) =>
    usersApi.acceptInvite(token, newPassword),
};
