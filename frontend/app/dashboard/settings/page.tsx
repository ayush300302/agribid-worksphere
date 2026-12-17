"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Calendar,
  KeyRound,
  Loader2,
  Save,
  Settings,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import { apiClient } from "@/lib/api/client";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useCurrentUser();

  const [fullName, setFullName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const displayedName = nameEdited ? fullName : (user?.full_name ?? "");

  const updateProfile = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiClient.patch("/auth/me", { full_name: name });
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["current-user"] });
      setNameEdited(false);
      toast.success("Profile updated successfully.");
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, "Failed to update profile."));
    },
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      return res.data;
    },
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError("");
      toast.success("Password changed successfully.");
    },
    onError: (err) => {
      setPasswordError(
        extractApiErrorMessage(err, "Failed to change password."),
      );
    },
  });

  function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (displayedName.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    updateProfile.mutate(displayedName.trim());
  }

  function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    changePassword.mutate();
  }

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
        {/* Profile Form */}
        <form
          onSubmit={handleProfileSubmit}
          className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <UserIcon size={16} className="text-[#14532D]" />
            <h2 className="text-sm font-bold text-gray-900">Profile</h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Full Name
            </label>
            <input
              type="text"
              value={displayedName}
              onChange={(e) => {
                setNameEdited(true);
                setFullName(e.target.value);
              }}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Email
            </label>
            <input
              type="email"
              disabled
              value={user?.email ?? ""}
              className="w-full rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm text-gray-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Role
            </label>
            <input
              type="text"
              disabled
              value={user?.role ?? ""}
              className="w-full rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm text-gray-500"
            />
          </div>

          <button
            type="submit"
            disabled={updateProfile.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
          >
            {updateProfile.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            Save Profile
          </button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={handlePasswordSubmit}
          className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-[#14532D]" />
            <h2 className="text-sm font-bold text-gray-900">Change Password</h2>
          </div>

          {passwordError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {passwordError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D]"
            />
          </div>

          <button
            type="submit"
            disabled={changePassword.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
          >
            {changePassword.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <KeyRound size={14} />
            )}
            Update Password
          </button>
        </form>
      </div>

      {/* Quick Links */}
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
