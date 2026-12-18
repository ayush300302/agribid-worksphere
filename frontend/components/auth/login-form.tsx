"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { AxiosError } from "axios";

import { PasswordInput } from "@/components/ui/password-input";
import { authApi } from "@/lib/api/auth";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,

    onSuccess: async () => {
      try {
        await queryClient.fetchQuery({
          queryKey: ["current-user"],
          queryFn: authApi.getCurrentUser,
        });

        toast.success("Signed in successfully.");
        router.replace("/dashboard");
        router.refresh();
      } catch {
        setMessage(
          "Login succeeded, but user verification failed. Please try again.",
        );
      }
    },

    onError: (error: AxiosError<{ detail?: string }>) => {
      setMessage(
        error.response?.data?.detail ||
          "Unable to login. Please check your credentials.",
      );
    },
  });

  const onSubmit = (values: LoginFormValues) => {
    setMessage("");
    loginMutation.mutate(values);
  };

  const inputClasses =
    "block w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 opacity-100 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:cursor-not-allowed disabled:bg-gray-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">
            AgriBid WorkSphere
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Sign in to your workspace
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              disabled={loginMutation.isPending}
              {...register("email")}
              className={inputClasses}
            />

            {errors.email && (
              <p className="mt-1 text-sm text-red-600">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Password
            </label>

            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              disabled={loginMutation.isPending}
              {...register("password")}
              className={inputClasses}
            />

            {errors.password && (
              <p className="mt-1 text-sm text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Forgot Password Navigation */}
          <div className="flex justify-end -mt-2">
            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              disabled={loginMutation.isPending}
              className="text-sm font-medium text-green-700 hover:text-green-800 hover:underline disabled:opacity-50"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending ? "Signing in..." : "Sign in"}
          </button>

          {message && (
            <p role="alert" className="text-center text-sm text-red-600">
              {message}
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
