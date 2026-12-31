export const USER_ROLES = [
  "Admin",
  "Project Manager",
  "Developer",
  "Tester",
] as const;

export const ACCOUNT_STATUSES = ["Active", "Inactive", "Pending"] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type UserSortBy = "name" | "created_at" | "last_login";

export type {
  ExcelConfirmResponse,
  ExcelPreviewResponse,
  ExcelPreviewRow,
  ResendInviteResponse,
  User,
  UserCreate,
  UserDetail,
  UserRoleUpdate,
  UserUpdatePayload,
} from "@/lib/api/users";
