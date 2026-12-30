"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { LoginForm } from "@/components/login/login-form";
import { loginSchema, type LoginFormValues } from "@/schemas/login.schema";
import { loginService } from "@/services/login.service";

export function LoginContainer() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const loginMutation = useMutation({
    mutationFn: loginService.login,
    onSuccess: async () => {
      try {
        await queryClient.fetchQuery({
          queryKey: ["current-user"],
          queryFn: loginService.getCurrentUser,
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

  const onSubmit = handleSubmit((values) => {
    setMessage("");
    loginMutation.mutate(values);
  });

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

        <LoginForm
          register={register}
          errors={errors}
          message={message}
          isPending={loginMutation.isPending}
          isValid={isValid}
          onForgotPassword={() => router.push("/forgot-password")}
          onSubmit={onSubmit}
        />
      </div>
    </main>
  );
}
