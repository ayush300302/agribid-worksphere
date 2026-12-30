"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Calendar, Loader2, Settings } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { ProfileForm } from "@/components/settings/profile-form";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from "@/schemas/settings.schema";
import { settingsService } from "@/services/settings.service";

export function SettingsContainer() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useCurrentUser();
  const [passwordError, setPasswordError] = useState("");

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: "onChange",
    defaultValues: { fullName: "" },
  });

  const passwordForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onChange",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (user?.full_name) {
      profileForm.reset({ fullName: user.full_name });
    }
  }, [user?.full_name, profileForm]);

  const updateProfile = useMutation({
    mutationFn: (full_name: string) =>
      settingsService.updateProfile({ full_name }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["current-user"] });
      toast.success("Profile updated successfully.");
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, "Failed to update profile."));
    },
  });

  const changePassword = useMutation({
    mutationFn: (values: ChangePasswordFormValues) =>
      settingsService.changePassword({
        current_password: values.currentPassword,
        new_password: values.newPassword,
      }),
    onSuccess: () => {
      passwordForm.reset();
      setPasswordError("");
      toast.success("Password changed successfully.");
    },
    onError: (err) => {
      setPasswordError(
        extractApiErrorMessage(err, "Failed to change password."),
      );
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-gray-500">
        <Loader2 size={20} className="mr-2 animate-spin text-[#14532D]" />
        Loading settings...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Settings size={20} className="text-[#14532D]" />
          <h1 className="text-lg font-bold text-gray-900">Account Settings</h1>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Manage your profile details, password, and connected preferences.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <ProfileForm
          register={profileForm.register}
          errors={profileForm.formState.errors}
          email={user?.email ?? ""}
          role={user?.role ?? ""}
          isPending={updateProfile.isPending}
          isValid={profileForm.formState.isValid}
          onSubmit={profileForm.handleSubmit((values) =>
            updateProfile.mutate(values.fullName.trim()),
          )}
        />

        <ChangePasswordForm
          register={passwordForm.register}
          errors={passwordForm.formState.errors}
          serverError={passwordError}
          isPending={changePassword.isPending}
          isValid={passwordForm.formState.isValid}
          onSubmit={passwordForm.handleSubmit((values) => {
            setPasswordError("");
            changePassword.mutate(values);
          })}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/dashboard/notifications"
          className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs transition-colors hover:border-[#14532D]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-[#14532D]">
            <Bell size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">
              Notification Preferences
            </p>
            <p className="text-xs text-gray-500">
              Choose which alerts trigger in-app notifications.
            </p>
          </div>
        </Link>

        <Link
          href="/dashboard/calendar"
          className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs transition-colors hover:border-[#14532D]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-[#14532D]">
            <Calendar size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">
              Google Calendar Sync
            </p>
            <p className="text-xs text-gray-500">
              Connect your Google account and sync ticket deadlines.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
