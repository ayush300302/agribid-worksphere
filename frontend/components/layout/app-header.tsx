"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Search, Bell, ChevronDown, LogOut, Menu } from "lucide-react";

interface RouteMetadata {
  section: string;
  breadcrumb: string;
  title: string;
}

function getRouteMetadata(pathname: string): RouteMetadata {
  if (pathname.startsWith("/dashboard/users")) {
    return {
      section: "Administration",
      breadcrumb: "User Management",
      title: "User Management",
    };
  }

  if (pathname.startsWith("/dashboard/projects/")) {
    return {
      section: "Workspace",
      breadcrumb: "Projects / Details",
      title: "Project Details",
    };
  }

  if (pathname.startsWith("/dashboard/projects")) {
    return {
      section: "Workspace",
      breadcrumb: "Projects",
      title: "Projects",
    };
  }

  if (pathname.startsWith("/dashboard/teams")) {
    return {
      section: "Workspace",
      breadcrumb: "Teams",
      title: "Teams",
    };
  }

  if (pathname.startsWith("/dashboard/tickets/")) {
    return {
      section: "Workspace",
      breadcrumb: "Tickets / Details",
      title: "Ticket Details",
    };
  }

  if (pathname.startsWith("/dashboard/tickets")) {
    return {
      section: "Workspace",
      breadcrumb: "Tickets",
      title: "Tickets",
    };
  }

  return {
    section: "Workspace",
    breadcrumb: "Dashboard",
    title: "Overview",
  };
}

interface AppHeaderProps {
  onOpenMobileMenu?: () => void;
}

export function AppHeader({ onOpenMobileMenu }: AppHeaderProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const routeMeta = getRouteMetadata(pathname);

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
    <header className="flex h-[68px] items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6">
      {/* Left: mobile menu button + dynamic breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 md:hidden"
          >
            <Menu size={20} />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>{routeMeta.section}</span>
            <span>/</span>
            <span className="truncate font-medium text-gray-700">
              {routeMeta.breadcrumb}
            </span>
          </div>

          <h2 className="mt-1 truncate text-base font-semibold text-gray-900">
            {routeMeta.title}
          </h2>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-4 sm:gap-5">
        {/* Search placeholder */}
        <div
          title="Global search coming in Sprint 3"
          className="hidden w-56 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 lg:flex"
        >
          <Search size={15} className="text-gray-400" />
          <span className="text-xs text-gray-400">
            Search workspace...
          </span>
        </div>

        {/* Notification icon placeholder */}
        <div
          className="relative text-gray-400"
          aria-label="Notifications coming in Sprint 3"
          title="Notifications coming in Sprint 3"
        >
          <Bell size={19} />
        </div>

        {/* User profile dropdown */}
        <div className="relative border-l border-gray-200 pl-4 sm:pl-5" ref={menuRef}>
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
                {user?.role || user?.email || ""}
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
              className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
            >
              <div className="border-b border-gray-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-gray-800">
                  {user?.full_name || "User"}
                </p>
                <p className="truncate text-xs text-gray-400">
                  {user?.email || ""}
                </p>
                {user?.role && (
                  <p className="mt-1 inline-block rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-[#14532D]">
                    {user.role}
                  </p>
                )}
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
