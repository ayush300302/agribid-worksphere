"use client";

import { Loader2, Save, User as UserIcon } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { ProfileFormValues } from "@/schemas/settings.schema";

interface ProfileFormProps {
  register: UseFormRegister<ProfileFormValues>;
  errors: FieldErrors<ProfileFormValues>;
  email: string;
  role: string;
  isPending: boolean;
  isValid: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function ProfileForm({
  register,
  errors,
  email,
  role,
  isPending,
  isValid,
  onSubmit,
}: ProfileFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <UserIcon size={16} className="text-[#14532D]" />
        <h2 className="text-sm font-bold text-gray-900">Profile</h2>
      </div>

      <div>
        <label
          htmlFor="settings-full-name"
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          Full Name <span className="text-red-500">*</span>
        </label>
        <input
          id="settings-full-name"
          type="text"
          {...register("fullName")}
          className={`w-full rounded-lg border px-3 py-2 text-sm text-gray-800 outline-none ${
            errors.fullName
              ? "border-red-400 focus:border-red-500"
              : "border-gray-200 focus:border-[#14532D]"
          }`}
        />
        {errors.fullName && (
          <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-gray-600">
          Email
        </label>
        <input
          type="email"
          disabled
          value={email}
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
          value={role}
          className="w-full rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm text-gray-500"
        />
      </div>

      <button
        type="submit"
        disabled={isPending || !isValid}
        className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Save size={14} />
        )}
        Save Profile
      </button>
    </form>
  );
}
