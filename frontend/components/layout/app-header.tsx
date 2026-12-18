"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  FolderKanban,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Ticket as TicketIcon,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { useTheme } from "@/components/theme-provider";
import { useGlobalSearch } from "@/components/hooks/use-dashboard";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/components/hooks/use-notifications";
import type { NotificationItem } from "@/lib/api/notifications";

interface RouteMetadata {
  section: string;
  breadcrumb: string;
  title: string;
}

function getRouteMetadata(pathname: string): RouteMetadata {
  if (pathname.startsWith("/dashboard/users")) {
    return {
      section: "Organization",
      breadcrumb: "User Management",
      title: "User Management",
    };
  }

  if (pathname.startsWith("/dashboard/my-work")) {
    return {
      section: "Overview",
      breadcrumb: "My Work",
      title: "My Work",
    };
  }

  if (pathname.startsWith("/dashboard/projects/")) {
    return {
      section: "Planning",
      breadcrumb: "Projects / Details",
      title: "Project Details",
    };
  }

  if (pathname.startsWith("/dashboard/projects")) {
    return {
      section: "Planning",
      breadcrumb: "Projects",
      title: "Projects",
    };
  }

  if (pathname.startsWith("/dashboard/teams")) {
    return {
      section: "Organization",
      breadcrumb: "Teams",
      title: "Teams",
    };
  }

  if (pathname.startsWith("/dashboard/tickets/")) {
    return {
      section: "Planning",
      breadcrumb: "Tickets / Details",
      title: "Ticket Details",
    };
  }

  if (pathname.startsWith("/dashboard/tickets")) {
    return {
      section: "Planning",
      breadcrumb: "Tickets",
      title: "Tickets",
    };
  }

  if (pathname.startsWith("/dashboard/backlog")) {
    return {
      section: "Planning",
      breadcrumb: "Backlog",
      title: "Backlog",
    };
  }

  if (pathname.startsWith("/dashboard/sprints")) {
    return {
      section: "Planning",
      breadcrumb: "Sprints",
      title: "Sprints",
    };
  }

  if (pathname.startsWith("/dashboard/calendar")) {
    return {
      section: "Planning",
      breadcrumb: "Calendar",
      title: "Calendar",
    };
  }

  if (pathname.startsWith("/dashboard/reports")) {
    return {
      section: "Planning",
      breadcrumb: "Reports",
      title: "Reports & Analytics",
    };
  }

  if (pathname.startsWith("/dashboard/github")) {
    return {
      section: "Planning",
      breadcrumb: "GitHub Activity",
      title: "GitHub Activity",
    };
  }

  if (pathname.startsWith("/dashboard/settings")) {
    return {
      section: "Organization",
      breadcrumb: "Settings",
      title: "Account Settings",
    };
  }

  if (pathname.startsWith("/dashboard/notifications")) {
    return {
      section: "Overview",
      breadcrumb: "Notifications",
      title: "Notifications",
    };
  }

  return {
    section: "Overview",
    breadcrumb: "Dashboard",
    title: "Overview",
  };
}

function formatNotifTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface AppHeaderProps {
  onOpenMobileMenu?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  notificationsLive?: boolean;
}

export function AppHeader({
  onOpenMobileMenu,
  sidebarCollapsed = false,
  onToggleSidebar,
  notificationsLive = false,
}: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const routeMeta = getRouteMetadata(pathname);

  const { data: notifData, isLoading: notifsLoading } = useNotifications(
    { page: 1, page_size: 8 },
    Boolean(user),
  );
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const { data: searchResults, isFetching: searchLoading } = useGlobalSearch(
    debouncedSearch,
    Boolean(user) && debouncedSearch.trim().length > 0,
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setIsMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setIsNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setIsSearchOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setIsNotifOpen(false);
        setIsSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const initials = user?.full_name
    ? user.full_name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  const unreadCount = notifData?.unread_count ?? 0;
  const recentNotifs = notifData?.items ?? [];

  async function handleNotificationClick(item: NotificationItem) {
    setIsNotifOpen(false);
    if (!item.is_read) {
      markRead.mutate(item.id);
    }
    if (item.ticket_id) {
      router.push(`/dashboard/tickets/${item.ticket_id}`);
    } else if (item.project_id) {
      router.push(`/dashboard/projects/${item.project_id}`);
    } else {
      router.push("/dashboard/notifications");
    }
  }

  const totalSearchMatches =
    (searchResults?.tickets.length ?? 0) +
    (searchResults?.projects.length ?? 0) +
    (searchResults?.teams.length ?? 0) +
    (searchResults?.users.length ?? 0);

  return (
    <header className="flex h-[68px] items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6">
      {/* Left: menu/sidebar trigger + dynamic breadcrumb */}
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

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={
              sidebarCollapsed
                ? "Expand sidebar (Ctrl+B)"
                : "Collapse sidebar (Ctrl+B)"
            }
            className="hidden rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D] md:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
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
      <div className="flex items-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="rounded-lg border border-gray-200 p-2 text-gray-600 transition-colors hover:border-[#14532D] hover:bg-green-50 hover:text-[#14532D]"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        {/* Global Search */}
        <div className="relative hidden md:block" ref={searchRef}>
          <div className="flex w-64 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50/70 px-3 py-1.5 focus-within:border-[#14532D] focus-within:bg-white lg:w-72">
            <Search size={15} className="shrink-0 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setIsSearchOpen(true);
              }}
              placeholder="Search tickets, projects, teams..."
              className="w-full bg-transparent text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                }}
                aria-label="Clear search"
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {isSearchOpen && debouncedSearch.length > 0 && (
            <div className="absolute right-0 top-full z-50 mt-2 max-h-[420px] w-96 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
              {searchLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-gray-500">
                  <Loader2 size={14} className="animate-spin text-[#14532D]" />
                  Searching workspace...
                </div>
              ) : totalSearchMatches === 0 ? (
                <p className="py-6 text-center text-xs text-gray-500">
                  No matching results found.
                </p>
              ) : (
                <div className="space-y-3 p-1">
                  {searchResults && searchResults.tickets.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Tickets
                      </p>
                      <div className="space-y-0.5">
                        {searchResults.tickets.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setIsSearchOpen(false);
                              router.push(`/dashboard/tickets/${t.id}`);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-green-50"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <TicketIcon
                                size={13}
                                className="shrink-0 text-[#14532D]"
                              />
                              <span className="shrink-0 font-mono font-semibold text-[#14532D]">
                                {t.ticket_key}
                              </span>
                              <span className="truncate font-medium text-gray-800">
                                {t.title}
                              </span>
                            </div>
                            <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">
                              {t.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults && searchResults.projects.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Projects
                      </p>
                      <div className="space-y-0.5">
                        {searchResults.projects.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setIsSearchOpen(false);
                              router.push(`/dashboard/projects/${p.id}`);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-green-50"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <FolderKanban
                                size={13}
                                className="shrink-0 text-[#14532D]"
                              />
                              <span className="font-mono font-semibold text-gray-700">
                                {p.key}
                              </span>
                              <span className="truncate font-medium text-gray-800">
                                {p.name}
                              </span>
                            </div>
                            <span className="text-[10px] text-gray-500">
                              {p.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults && searchResults.teams.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Teams
                      </p>
                      <div className="space-y-0.5">
                        {searchResults.teams.map((tm) => (
                          <button
                            key={tm.id}
                            type="button"
                            onClick={() => {
                              setIsSearchOpen(false);
                              router.push("/dashboard/teams");
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-green-50"
                          >
                            <Users
                              size={13}
                              className="shrink-0 text-[#14532D]"
                            />
                            <span className="truncate font-medium text-gray-800">
                              {tm.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults && searchResults.users.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        People
                      </p>
                      <div className="space-y-0.5">
                        {searchResults.users.map((u) => (
                          <div
                            key={u.id}
                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <UserIcon
                                size={13}
                                className="shrink-0 text-gray-400"
                              />
                              <span className="truncate font-medium text-gray-800">
                                {u.full_name}
                              </span>
                            </div>
                            <span className="shrink-0 text-[10px] text-gray-400">
                              {u.role || u.email}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications Bell Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setIsNotifOpen((open) => !open)}
            aria-label="Open notifications"
            className="relative rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100 hover:text-[#14532D]"
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl sm:w-96">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900">
                    Notifications
                  </h3>
                  {notificationsLive && (
                    <span
                      title="Real-time SSE updates active"
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Live
                    </span>
                  )}
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                      {unreadCount} unread
                    </span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markAllRead.isPending}
                    onClick={() => markAllRead.mutate()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline disabled:opacity-50"
                  >
                    <CheckCheck size={13} />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
                {notifsLoading ? (
                  <div className="flex items-center justify-center py-8 text-xs text-gray-500">
                    <Loader2
                      size={15}
                      className="mr-2 animate-spin text-[#14532D]"
                    />
                    Loading notifications...
                  </div>
                ) : recentNotifs.length === 0 ? (
                  <p className="py-10 text-center text-xs text-gray-500">
                    You are all caught up!
                  </p>
                ) : (
                  recentNotifs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-gray-50 ${
                        item.is_read ? "bg-white" : "bg-green-50/50"
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.is_read ? "bg-transparent" : "bg-[#14532D]"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-gray-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[10px] text-gray-400">
                          {formatNotifTime(item.created_at)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-2.5 text-center">
                <Link
                  href="/dashboard/notifications"
                  onClick={() => setIsNotifOpen(false)}
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  View all notifications &amp; preferences
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User profile dropdown */}
        <div
          className="relative border-l border-gray-200 pl-4 sm:pl-5"
          ref={menuRef}
        >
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
