import { authApi } from "@/lib/api/auth";
import type { LoginPayload } from "@/types/login.types";

export const loginService = {
  login: async (payload: LoginPayload) => authApi.login(payload),
  getCurrentUser: async () => authApi.getCurrentUser(),
};
