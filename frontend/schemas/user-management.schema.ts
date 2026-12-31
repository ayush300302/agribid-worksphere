import { z } from "zod";
import { ACCOUNT_STATUSES, USER_ROLES } from "@/types/user-management.types";

export const createUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .min(2, "Full name must be at least 2 characters.")
    .max(150, "Full name must be 150 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address."),
  role: z.enum(USER_ROLES),
});

export const editUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .min(2, "Full name must be at least 2 characters.")
    .max(150, "Full name must be 150 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address."),
  role: z.enum(USER_ROLES),
  account_status: z.enum(ACCOUNT_STATUSES),
});

export const acceptInviteSchema = z
  .object({
    newPassword: z
      .string()
      .min(1, "Password is required.")
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type CreateUserFormValues = z.infer<typeof createUserSchema>;
export type EditUserFormValues = z.infer<typeof editUserSchema>;
export type AcceptInviteFormValues = z.infer<typeof acceptInviteSchema>;
