"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Leaf } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { AcceptInviteForm } from "@/components/accept-invite/accept-invite-form";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import {
  acceptInviteSchema,
  type AcceptInviteFormValues,
} from "@/schemas/user-management.schema";
import { userManagementService } from "@/services/user-management.service";

export function AcceptInviteContainer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get("token") ?? "");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (searchParams.get("token")) {
      window.history.replaceState({}, "", "/accept-invite");
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<AcceptInviteFormValues>({
    resolver: zodResolver(acceptInviteSchema),
    mode: "onChange",
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setErrorMsg("");

    if (!token) {
      setErrorMsg(
        "Missing invitation token. Please open the link from your email.",
      );
      return;
    }

    try {
      await userManagementService.acceptInvite(token, values.newPassword);
      toast.success("Account activated! Please sign in.");
      router.push("/login");
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        "Invalid or expired invitation link.",
      );
      setErrorMsg(msg);
      toast.error(msg);
    }
  });

  return (
    <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-[#A3E635]">
          <Leaf size={22} />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">Activate Account</h1>
          <p className="text-xs text-gray-500">AgriBid WorkSphere</p>
        </div>
      </div>

      <AcceptInviteForm
        register={register}
        errors={errors}
        errorMsg={errorMsg}
        isSubmitting={isSubmitting}
        isValid={isValid}
        onSubmit={onSubmit}
      />
    </div>
  );
}
