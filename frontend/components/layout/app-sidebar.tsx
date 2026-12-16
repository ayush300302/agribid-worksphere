"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Leaf,
  ListTodo,
  Rocket,
  Settings,
  Ticket,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useNotifications } from "@/components/hooks/use-notifications";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  comingSoon?: boolean;
  adminOnly?: boolean;
  showUnreadBadge?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { name: "My Work", href: "/dashboard/my-work", icon: BriefcaseBusiness },
      {
        name: "Notifications",
        href: "/dashboard/notifications",
        icon: Bell,
        showUnreadBadge: true,
      },
    ],
  },
  {
    label: "Planning",
    items: [
      { name: "Projects", href: "/dashboard/projects", icon: FolderKanban },
      { name: "Tickets", href: "/dashboard/tickets", icon: Ticket },
      { name: "Backlog", href: "/dashboard/backlog", icon: ListTodo },
      { name: "Sprints", href: "/dashboard/sprints", icon: Rocket },
      { name: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Organization",
    items: [
      { name: "Teams", href: "/dashboard/teams", icon: Users },
      {
        name: "User Management",
        href: "/dashboard/users",
        icon: UserCog,
        adminOnly: true,
      },
    ],
  },
  {
    label: "Coming Soon",
    items: [
      { name: "Reports", href: "#", icon: BarChart3, comingSoon: true },
      {
        name: "GitHub Activity",
        href: "#",
        icon: GitBranch,
        comingSoon: true,
      },
    ],
  },
];

interface TooltipState {
  label: string;
  badge?: string;
  top: number;
  left: number;
}

interface AppSidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function AppSidebar({
  mobileOpen = false,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { data: currentUser } = useCurrentUser();
  const { data: notifData } = useNotifications(
    { page: 1, page_size: 8 },
    Boolean(currentUser),
  );

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const isAdmin = currentUser?.role === "Admin";
  const unreadCount = notifData?.unread_count ?? 0;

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

  function showTooltip(
    element: HTMLElement,
    label: string,
    badge?: string,
  ) {
    const rect = element.getBoundingClientRect();
    setTooltip({
      label,
      badge,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  }

  function hideTooltip() {
    setTooltip(null);
  }

  function renderSidebar(isCollapsed: boolean, showMobileClose: boolean) {
    return (
      <aside
        className={`relative flex h-full shrink-0 flex-col border-r border-gray-200 bg-white transition-[width] duration-200 ease-in-out ${
          isCollapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {/* Rail toggle button (desktop sidebar-07 pattern) */}
        {!showMobileClose && onToggleCollapse && (
          <button
            type="button"
            onClick={() => {
              hideTooltip();
              onToggleCollapse();
            }}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={
              isCollapsed
                ? "Expand sidebar (Ctrl+B)"
                : "Collapse sidebar (Ctrl+B)"
            }
            className="absolute -right-3 top-6 z-20 hidden h-6 w-6 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition-colors hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D] md:flex"
          >
            {isCollapsed ? (
              <ChevronRight size={14} />
            ) : (
              <ChevronLeft size={14} />
            )}
          </button>
        )}

        {/* Branding header */}
        <div
          className={`flex h-[68px] shrink-0 items-center border-b border-gray-100 ${
            isCollapsed ? "justify-center px-3" : "justify-between gap-3 px-5"
          }`}
        >
          <Link
            href="/dashboard"
            onClick={() => onClose?.()}
            className={`flex items-center gap-3 ${isCollapsed ? "justify-center" : ""}`}
            onMouseEnter={(e) => {
              if (isCollapsed) {
                showTooltip(e.currentTarget, "AgriBid WorkSphere");
              }
            }}
            onMouseLeave={hideTooltip}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-[#A3E635] shadow-sm">
              <Leaf size={20} />
            </div>

            {!isCollapsed && (
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight text-gray-900">
                  AgriBid
                </h1>
                <p className="truncate text-[11px] text-gray-500">WorkSphere</p>
              </div>
            )}
          </Link>

          {showMobileClose && onClose && (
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

        {/* Grouped Workspace Navigation */}
        <nav
          aria-label="Sidebar Navigation"
          className={`flex-1 overflow-y-auto py-4 ${
            isCollapsed ? "space-y-2.5 px-2.5" : "space-y-4 px-3.5"
          }`}
        >
          {NAV_GROUPS.map((group, groupIndex) => {
            const visibleItems = group.items.filter(
              (item) => !item.adminOnly || isAdmin,
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                {isCollapsed ? (
                  groupIndex > 0 && (
                    <div className="mx-auto mb-2.5 h-px w-7 bg-gray-200" />
                  )
                ) : (
                  <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    {group.label}
                  </p>
                )}

                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isComingSoon = Boolean(item.comingSoon);
                    const isActive =
                      !isComingSoon &&
                      (item.href === "/dashboard"
                        ? pathname === item.href
                        : pathname.startsWith(item.href));

                    const badgeText = isComingSoon
                      ? "Soon"
                      : item.showUnreadBadge && unreadCount > 0
                        ? unreadCount > 99
                          ? "99+"
                          : String(unreadCount)
                        : undefined;

                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        aria-disabled={isComingSoon}
                        aria-label={item.name}
                        onClick={(event) => {
                          if (isComingSoon) {
                            event.preventDefault();
                            return;
                          }
                          onClose?.();
                        }}
                        onMouseEnter={(e) => {
                          if (isCollapsed) {
                            showTooltip(e.currentTarget, item.name, badgeText);
                          }
                        }}
                        onFocus={(e) => {
                          if (isCollapsed) {
                            showTooltip(e.currentTarget, item.name, badgeText);
                          }
                        }}
                        onMouseLeave={hideTooltip}
                        onBlur={hideTooltip}
                        className={`relative flex items-center rounded-lg text-sm font-medium transition-colors ${
                          isCollapsed
                            ? "mx-auto h-10 w-10 justify-center p-0"
                            : "gap-2.5 px-2.5 py-2"
                        } ${
                          isActive
                            ? "bg-[#14532D] text-white shadow-sm"
                            : isComingSoon
                              ? "cursor-not-allowed text-gray-400"
                              : "text-gray-600 hover:bg-green-50 hover:text-[#14532D]"
                        }`}
                      >
                        <Icon
                          size={18}
                          strokeWidth={1.8}
                          className="shrink-0"
                        />

                        {!isCollapsed && (
                          <span className="truncate">{item.name}</span>
                        )}

                        {!isCollapsed && isComingSoon && (
                          <span className="ml-auto rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-400">
                            Soon
                          </span>
                        )}

                        {!isCollapsed &&
                          item.showUnreadBadge &&
                          unreadCount > 0 && (
                            <span
                              className={`ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                isActive
                                  ? "bg-[#A3E635] text-[#14532D]"
                                  : "bg-[#14532D] text-white"
                              }`}
                            >
                              {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                          )}

                        {isCollapsed &&
                          item.showUnreadBadge &&
                          unreadCount > 0 && (
                            <span
                              aria-hidden="true"
                              className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#A3E635] ring-2 ring-white"
                            />
                          )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          className={`shrink-0 border-t border-gray-100 ${
            isCollapsed ? "p-2.5" : "p-3.5"
          }`}
        >
          <div
            onMouseEnter={(e) => {
              if (isCollapsed) {
                showTooltip(e.currentTarget, "Settings", "Soon");
              }
            }}
            onMouseLeave={hideTooltip}
            className={`flex cursor-not-allowed items-center rounded-lg text-sm font-medium text-gray-400 ${
              isCollapsed
                ? "mx-auto h-10 w-10 justify-center p-0"
                : "gap-2.5 px-2.5 py-2"
            }`}
          >
            <Settings size={18} strokeWidth={1.8} className="shrink-0" />
            {!isCollapsed && (
              <>
                <span className="truncate">Settings</span>
                <span className="ml-auto rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-400">
                  Soon
                </span>
              </>
            )}
          </div>

          {!isCollapsed && (
            <div className="mt-2 flex items-center justify-between px-2.5 text-[11px] text-gray-400">
              <span>AgriBid WorkSphere</span>
              <span className="rounded border border-gray-200 px-1 py-0.5 font-mono text-[10px]">
                Ctrl+B
              </span>
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <div className="hidden h-screen md:flex">
        {renderSidebar(collapsed, false)}
      </div>

      {/* Mobile / tablet slide-over drawer (always expanded) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{renderSidebar(false, true)}</div>
        </div>
      )}

      {/* Floating tooltip for collapsed desktop icon-rail */}
      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="pointer-events-none fixed z-50 hidden -translate-y-1/2 items-center gap-2 rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg md:flex"
        >
          <span>{tooltip.label}</span>
          {tooltip.badge && (
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-gray-200">
              {tooltip.badge}
            </span>
          )}
        </div>
      )}
    </>
  );
}
