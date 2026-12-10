"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  FolderKanban,
  Users,
  Ticket,
  ListTodo,
  CalendarDays,
  BarChart3,
  GitBranch,
  Settings,
  Leaf,
  UserCog,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "My Work", href: "#", icon: BriefcaseBusiness },
  { name: "Projects", href: "/dashboard/projects", icon: FolderKanban },
  { name: "Teams", href: "/dashboard/teams", icon: Users },
  { name: "Tickets", href: "#", icon: Ticket },
  { name: "Backlog", href: "#", icon: ListTodo },
  { name: "Calendar", href: "#", icon: CalendarDays },
  { name: "Reports", href: "#", icon: BarChart3 },
  { name: "GitHub Activity", href: "#", icon: GitBranch },
];

interface AppSidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function AppSidebar({
  mobileOpen = false,
  onClose,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { data: currentUser } = useCurrentUser();

  const isAdmin = currentUser?.role === "Admin";

  useEffect(() => {
    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onClose]);

  const sidebarContent = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
      {/* Branding */}
      <div className="flex h-20 items-center justify-between gap-3 border-b border-gray-100 px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-[#A3E635]">
            <Leaf size={23} />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight text-gray-900">
              AgriBid
            </h1>
            <p className="text-xs text-gray-500">WorkSphere</p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 md:hidden"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Workspace Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Workspace
        </p>

        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href !== "#" &&
            (item.href === "/dashboard"
              ? pathname === item.href
              : pathname.startsWith(item.href));

          const isComingSoon = item.href === "#";

          return (
            <Link
              key={item.name}
              href={item.href}
              aria-disabled={isComingSoon}
              onClick={(event) => {
                if (isComingSoon) {
                  event.preventDefault();
                  return;
                }
                onClose?.();
              }}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#14532D] text-white shadow-sm"
                  : isComingSoon
                    ? "cursor-not-allowed text-gray-400"
                    : "text-gray-600 hover:bg-green-50 hover:text-[#14532D]"
              }`}
            >
              <Icon size={19} strokeWidth={1.8} />
              {item.name}

              {isComingSoon && (
                <span className="ml-auto text-[10px] text-gray-400">
                  Soon
                </span>
              )}
            </Link>
          );
        })}

        {/* Administration - Admin only */}
        {isAdmin && (
          <div className="pt-6">
            <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
              Administration
            </p>

            <Link
              href="/dashboard/users"
              onClick={() => onClose?.()}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/users")
                  ? "bg-[#14532D] text-white shadow-sm"
                  : "text-gray-600 hover:bg-green-50 hover:text-[#14532D]"
              }`}
            >
              <UserCog size={19} strokeWidth={1.8} />
              User Management
            </Link>
          </div>
        )}
      </nav>

      {/* Settings */}
      <div className="border-t border-gray-100 p-4">
        <div
          title="Settings coming in a later sprint"
          className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-400"
        >
          <Settings size={19} strokeWidth={1.8} />
          Settings
          <span className="ml-auto text-[10px] text-gray-400">Soon</span>
        </div>

        <p className="mt-3 px-3 text-xs text-gray-400">
          AgriBid WorkSphere
        </p>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden h-screen md:flex">{sidebarContent}</div>

      {/* Mobile / tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
