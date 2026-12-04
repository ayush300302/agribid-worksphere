
"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { Search, Bell, ChevronDown } from "lucide-react";

export function AppHeader() {
  const { user } = useAuth();

  const initials = user?.full_name
    ? user.full_name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  return (
    <header className="flex h-[68px] items-center justify-between border-b border-gray-200 bg-white px-6">
      {/* Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>Workspace</span>
          <span>/</span>
          <span className="font-medium text-gray-700">
            Dashboard
          </span>
        </div>

        <h2 className="mt-1 text-base font-semibold text-gray-900">
          Overview
        </h2>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-5">
        {/* Search display */}
        <div className="hidden w-56 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 md:flex">
          <Search size={15} className="text-gray-400" />
          <span className="text-xs text-gray-400">
            Search workspace...
          </span>
        </div>

        {/* Notification visual placeholder */}
        <div
          className="relative text-gray-500"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={19} />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-red-500" />
        </div>

        {/* User profile */}
        <div className="flex items-center gap-2.5 border-l border-gray-200 pl-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#14532D] text-xs font-semibold text-white">
            {initials}
          </div>

          <div className="hidden sm:block">
            <p className="text-xs font-semibold text-gray-800">
              {user?.full_name || "User"}
            </p>
            <p className="text-[11px] text-gray-400">
              {user?.email || ""}
            </p>
          </div>

          <ChevronDown size={15} className="text-gray-400" />
        </div>
      </div>
    </header>
  );
}
