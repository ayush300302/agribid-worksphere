"use client";

import { Loader2, SlidersHorizontal } from "lucide-react";
import type {
  NotificationPreferencesUpdate,
  NotificationPrefRow,
} from "@/types/notifications.types";

interface NotificationPreferencesCardProps {
  rows: NotificationPrefRow[];
  prefs: Record<string, unknown> | undefined;
  isLoading: boolean;
  isUpdating: boolean;
  onTogglePreference: (
    key: keyof NotificationPreferencesUpdate,
    nextVal: boolean,
  ) => void;
}

export function NotificationPreferencesCard({
  rows,
  prefs,
  isLoading,
  isUpdating,
  onTogglePreference,
}: NotificationPreferencesCardProps) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:self-start">
      <div className="flex items-center gap-2">
        <SlidersHorizontal size={16} className="text-[#14532D]" />
        <h2 className="text-sm font-bold text-gray-900">
          Notification Preferences
        </h2>
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Choose which workspace events trigger alerts for your account.
      </p>

      {isLoading || !prefs ? (
        <div className="flex items-center py-8 text-xs text-gray-500">
          <Loader2 size={15} className="mr-2 animate-spin text-[#14532D]" />
          Loading preferences...
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {rows.map((row) => {
            const checked = Boolean(prefs[row.key]);
            return (
              <label
                key={row.key}
                className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50/70"
              >
                <div>
                  <p className="text-xs font-semibold text-gray-900">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    {row.description}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={isUpdating}
                  onChange={(event) =>
                    onTogglePreference(row.key, event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-[#14532D]"
                />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
