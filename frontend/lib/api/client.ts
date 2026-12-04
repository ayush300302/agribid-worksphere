
import axios from "axios";

export const apiClient = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000/api/v1",

  // Required for HttpOnly cookie authentication
  withCredentials: true,

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 10000,
});
