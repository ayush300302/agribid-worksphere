import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

// ==========================================
// Axios Instance
// ==========================================

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }
  return config;
});

// ==========================================
// Separate Refresh Axios Instance
// ==========================================

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 10000,
});

// ==========================================
// Request Configuration Types
// ==========================================

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// ==========================================
// Shared Refresh Promise
// ==========================================

let refreshPromise: Promise<void> | null = null;

// ==========================================
// Session Expiry Event
// ==========================================

function notifySessionExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:session-expired"));
  }
}

// ==========================================
// Response Interceptor
// ==========================================

apiClient.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    // Only handle unauthorized responses.
    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // Prevent infinite retry loops.
    if (originalRequest._retry) {
      return Promise.reject(error);
    }

    // Exclude authentication endpoints.
    const requestUrl = originalRequest.url || "";

    const excludedEndpoints = [
      "/auth/login",
      "/auth/register",
      "/auth/logout",
      "/auth/refresh",
    ];

    if (excludedEndpoints.some((endpoint) => requestUrl.includes(endpoint))) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    // ==========================================
    // Refresh Access Token
    // ==========================================

    if (!refreshPromise) {
      refreshPromise = refreshClient
        .post("/auth/refresh")
        .then(() => {
          // Backend successfully issued new cookies.
        })
        .catch((refreshError) => {
          // Refresh failed. Notify AuthProvider.
          notifySessionExpired();

          throw refreshError;
        })
        .finally(() => {
          refreshPromise = null;
        });
    }

    try {
      // All simultaneous 401 requests share this promise.
      await refreshPromise;

      // Retry the original request with the new cookies.
      return await apiClient(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
