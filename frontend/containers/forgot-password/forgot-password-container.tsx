"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Leaf } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { ForgotPasswordForm } from "@/components/forgot-password/forgot-password-form";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/schemas/forgot-password.schema";
import { forgotPasswordService } from "@/services/forgot-password.service";

export function ForgotPasswordContainer() {
  const [submittedMessage, setSubmittedMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onChange",
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const data = await forgotPasswordService.requestResetLink({
        email: values.email,
      });
      setSubmittedMessage(data.message);
      toast.success(
        "Check your email (or backend console in dev) for the reset link.",
      );
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Failed to request reset link."));
    }
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFCFA] p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-[#A3E635]">
            <Leaf size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Forgot Password</h1>
            <p className="text-xs text-gray-500">AgriBid WorkSphere</p>
          </div>
        </div>

        {submittedMessage ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-xs text-green-800">
              {submittedMessage}
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] hover:underline"
            >
              <ArrowLeft size={14} />
              Back to Sign In
            </Link>
          </div>
        ) : (
          <ForgotPasswordForm
            register={register}
            errors={errors}
            isSubmitting={isSubmitting}
            isValid={isValid}
            onSubmit={onSubmit}
          />
        )}
      </div>
    </div>
  );
}
