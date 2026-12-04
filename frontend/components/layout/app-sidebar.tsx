
"use client";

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

export function AppSidebar() {
  const pathname = usePathname();
  const { data: currentUser } = useCurrentUser();

  const isAdmin = currentUser?.role === "Admin";

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
      {/* Branding */}
      <div className="flex h-20 items-center gap-3 border-b border-gray-100 px-6">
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
                if (isComingSoon) event.preventDefault();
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
        <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600">
          <Settings size={19} strokeWidth={1.8} />
          Settings
        </div>

        <p className="mt-3 px-3 text-xs text-gray-400">
          AgriBid WorkSphere
        </p>
      </div>
    </aside>
  );
}
