"use client";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  ACCOUNT_STATUSES,
  USER_ROLES,
  type User,
  type UserSortBy,
} from "@/types/user-management.types";

function formatShortDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusBadge(status: string): string {
  switch (status) {
    case "Active":
      return "bg-green-50 text-green-700";
    case "Pending":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-red-50 text-red-700";
  }
}

function getStatusDot(status: string): string {
  switch (status) {
    case "Active":
      return "bg-green-600";
    case "Pending":
      return "bg-amber-500";
    default:
      return "bg-red-600";
  }
}

interface UsersTableProps {
  users: User[];
  totalCount: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  search: string;
  roleFilter: string;
  statusFilter: string;
  sortBy: UserSortBy;
  onSearchChange: (value: string) => void;
  onRoleFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onSortChange: (value: UserSortBy) => void;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onViewUser: (user: User) => void;
  onEditUser: (user: User) => void;
}

export function UsersTable({
  users,
  totalCount,
  page,
  totalPages,
  isLoading,
  isError,
  error,
  isFetching,
  search,
  roleFilter,
  statusFilter,
  sortBy,
  onSearchChange,
  onRoleFilterChange,
  onStatusFilterChange,
  onSortChange,
  onPageChange,
  onRefresh,
  onViewUser,
  onEditUser,
}: UsersTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Workspace Users
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            View and manage registered workspace accounts.
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={isFetching}
          className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="flex flex-col gap-3 border-b border-gray-100 p-5 lg:flex-row">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm text-gray-700 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(event) => onRoleFilterChange(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-600 outline-none focus:border-[#14532D]"
        >
          <option value="All">All Roles</option>
          {USER_ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => onStatusFilterChange(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-600 outline-none focus:border-[#14532D]"
        >
          <option value="All">All Statuses</option>
          {ACCOUNT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(event) => onSortChange(event.target.value as UserSortBy)}
          aria-label="Sort users"
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-600 outline-none focus:border-[#14532D]"
        >
          <option value="name">Sort: Name</option>
          <option value="created_at">Sort: Created Date</option>
          <option value="last_login">Sort: Last Login</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left">
          <thead className="bg-gray-50">
            <tr className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3.5">User ID</th>
              <th className="px-4 py-3.5">Full Name</th>
              <th className="px-4 py-3.5">Email</th>
              <th className="px-4 py-3.5">Role</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Created At</th>
              <th className="px-4 py-3.5">Last Login</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              [1, 2, 3, 4].map((row) => (
                <tr key={row}>
                  <td colSpan={8} className="px-6 py-4">
                    <div className="h-10 animate-pulse rounded-lg bg-gray-100" />
                  </td>
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-6 py-12 text-center text-sm text-red-600"
                >
                  Unable to load users.{" "}
                  {error instanceof Error ? error.message : ""}
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-6 py-12 text-center text-sm text-gray-500"
                >
                  No users found matching your filters.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const status =
                  user.account_status ||
                  (user.is_active ? "Active" : "Inactive");

                return (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-gray-50"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-gray-600">
                      #{user.id}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-50 text-xs font-semibold text-[#14532D]">
                          {user.full_name
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <span className="text-sm font-semibold text-gray-900">
                          {user.full_name}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-xs text-gray-600">
                      {user.email}
                    </td>

                    <td className="px-4 py-3.5 text-xs font-medium text-gray-700">
                      {user.role}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${getStatusBadge(status)}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${getStatusDot(status)}`}
                        />
                        {status}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-xs text-gray-600">
                      {formatShortDate(user.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-xs text-gray-600">
                      {user.last_login_at
                        ? formatShortDate(user.last_login_at)
                        : "Never"}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewUser(user)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                        >
                          <Eye size={13} />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditUser(user)}
                          className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-2.5 py-1.5 text-xs font-medium text-[#14532D] hover:bg-green-50"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && !isError && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-6 py-4 text-xs text-gray-500">
          <span>
            Showing {users.length} of {totalCount} users (Page {page} of{" "}
            {totalPages})
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(1, page - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
              >
                <ChevronLeft size={13} />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 disabled:opacity-50"
              >
                Next
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
