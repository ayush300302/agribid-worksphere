
"use client";

import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Search, Bell, ChevronDown, LogOut } from "lucide-react";

export function AppHeader() {
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials = user?.full_name
    ? user.full_name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="flex h-[68px] items-center justify-between border-b border-gray-200 bg-white px-6">
      {/* Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>Workspace</span>
          <span>/</span>
          <span className="font-medium text-gray-700">Dashboard</span>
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

        {/* User profile dropdown */}
        <div className="relative border-l border-gray-200 pl-5" ref={menuRef}>
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 rounded-lg py-1 text-left hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#14532D]/30"
          >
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

            <ChevronDown
              size={15}
              className={`text-gray-400 transition-transform ${
                isMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
            >
              <div className="border-b border-gray-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-gray-800">
                  {user?.full_name || "User"}
                </p>
                <p className="truncate text-xs text-gray-400">
                  {user?.email || ""}
                </p>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setIsMenuOpen(false);
                  await logout();
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
