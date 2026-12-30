import { apiClient } from "@/lib/api/client";
import type { ResetPasswordPayload } from "@/types/reset-password.types";

export const resetPasswordService = {
  resetPassword: async (payload: ResetPasswordPayload): Promise<void> => {
    await apiClient.post("/auth/reset-password", payload);
  },
};
