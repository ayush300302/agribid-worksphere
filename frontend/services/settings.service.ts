import { apiClient } from "@/lib/api/client";
import type {
  ChangePasswordPayload,
  UpdateProfilePayload,
} from "@/types/settings.types";

export const settingsService = {
  updateProfile: async (payload: UpdateProfilePayload) => {
    const res = await apiClient.patch("/auth/me", payload);
    return res.data;
  },
  changePassword: async (payload: ChangePasswordPayload) => {
    const res = await apiClient.post("/auth/change-password", payload);
    return res.data;
  },
};
