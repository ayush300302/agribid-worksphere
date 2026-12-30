import { apiClient } from "@/lib/api/client";
import type {
  ForgotPasswordPayload,
  ForgotPasswordResponse,
} from "@/types/forgot-password.types";

export const forgotPasswordService = {
  requestResetLink: async (
    payload: ForgotPasswordPayload,
  ): Promise<ForgotPasswordResponse> => {
    const res = await apiClient.post<ForgotPasswordResponse>(
      "/auth/forgot-password",
      { email: payload.email.trim() },
    );
    return res.data;
  },
};
