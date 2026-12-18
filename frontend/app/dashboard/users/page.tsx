
"use client";

import { useState } from "react";
import {
  Search,
  UserPlus,
  Users,
  ShieldCheck,
  UserCheck,
  UserX,
  RefreshCw,
  X,
  ShieldAlert,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { PasswordInput } from "@/components/ui/password-input";

import {
  useUsers,
  useCreateUser,
  useUpdateUserStatus,
  useUpdateUserRole,
} from "@/components/hooks/use-users";

import type { UserCreate, UserRoleUpdate } from "@/lib/api/users";

const roles = [
  "Admin",
  "Project Manager",
  "Developer",
  "Tester",
] as const;

const initialForm: UserCreate = {
  full_name: "",
  email: "",
  password: "",
  role: "Developer",
};

export default function UsersPage() {
  const { user, isLoading: isAuthLoading } = useAuth();

  const isAdmin = user?.role === "Admin";

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState<UserCreate>(initialForm);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");

  const {
    data: users = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useUsers(isAdmin);

  const createUser = useCreateUser();
  const updateUserStatus = useUpdateUserStatus();
  const updateUserRole = useUpdateUserRole();

  const filteredUsers = users.filter((user) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      user.full_name.toLowerCase().includes(searchText) ||
      user.email.toLowerCase().includes(searchText);

    const matchesRole =
      roleFilter === "All" || user.role === roleFilter;

    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "Active" && user.is_active) ||
      (statusFilter === "Inactive" && !user.is_active);

    return matchesSearch && matchesRole && matchesStatus;
  });

  const activeUsers = users.filter((user) => user.is_active).length;
  const inactiveUsers = users.length - activeUsers;
  const adminUsers = users.filter((user) => user.role === "Admin").length;

  async function handleCreateUser(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setFormError("");

    try {
      await createUser.mutateAsync(form);
      setForm(initialForm);
      setShowCreateForm(false);
    } catch (err: unknown) {
      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof err.response === "object" &&
        err.response !== null &&
        "data" in err.response &&
        typeof err.response.data === "object" &&
        err.response.data !== null &&
        "detail" in err.response.data
          ? String(err.response.data.detail)
          : "Unable to create user. Please try again.";

      setFormError(message);
    }
  }

  async function handleStatusChange(
    userId: number,
    currentStatus: boolean,
  ) {
    const action = currentStatus ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this user?`)) {
      return;
    }

    setActionError("");

    try {
      await updateUserStatus.mutateAsync({
        userId,
        data: { is_active: !currentStatus },
      });
    } catch (err: unknown) {
      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof err.response === "object" &&
        err.response !== null &&
        "data" in err.response &&
        typeof err.response.data === "object" &&
        err.response.data !== null &&
        "detail" in err.response.data
          ? String(err.response.data.detail)
          : "Unable to update user status. Please try again.";
      setActionError(message);
    }
  }

  async function handleRoleChange(
    userId: number,
    currentRole: string,
    newRole: UserRoleUpdate["role"],
  ) {
    if (currentRole === newRole) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to change this user's role from ${currentRole} to ${newRole}?`,
    );

    if (!confirmed) {
      return;
    }

    setActionError("");

    try {
      await updateUserRole.mutateAsync({
        userId,
        data: { role: newRole },
      });
    } catch (err: unknown) {
      const message =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof err.response === "object" &&
        err.response !== null &&
        "data" in err.response &&
        typeof err.response.data === "object" &&
        err.response.data !== null &&
        "detail" in err.response.data
          ? String(err.response.data.detail)
          : "Unable to update user role. Please check your permissions and try again.";
      setActionError(message);
    }
  }

  // Wait until authentication has been resolved.
  if (isAuthLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-gray-500">
          Checking permissions...
        </p>
      </div>
    );
  }

  // Only Admin users can access User Management.
  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <ShieldAlert size={28} className="text-red-600" />
          </div>

          <h1 className="mt-5 text-xl font-bold text-gray-900">
            Access Denied
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            You do not have permission to access User Management.
            Please contact your administrator if you need access.
          </p>

          <p className="mt-5 text-xs font-medium text-gray-400">
            Error 403 · Forbidden
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Page Heading */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#14532D]">
            Administration
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            User Management
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage workspace users, roles, and account access.
          </p>
        </div>

        <button
          onClick={() => {
            setForm(initialForm);
            setFormError("");
            setShowCreateForm(true);
          }}
          className="flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800"
        >
          <UserPlus size={17} />
          Create User
        </button>
      </section>

      {/* Action Error Banner */}
      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError("")}
            aria-label="Dismiss error"
            className="rounded p-1 hover:bg-red-100"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Users",
            value: users.length,
            icon: Users,
            color: "text-green-700",
            bg: "bg-green-50",
          },
          {
            label: "Active Users",
            value: activeUsers,
            icon: UserCheck,
            color: "text-blue-700",
            bg: "bg-blue-50",
          },
          {
            label: "Inactive Users",
            value: inactiveUsers,
            icon: UserX,
            color: "text-orange-700",
            bg: "bg-orange-50",
          },
          {
            label: "Administrators",
            value: adminUsers,
            icon: ShieldCheck,
            color: "text-violet-700",
            bg: "bg-violet-50",
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  {stat.label}
                </p>

                <div className={`rounded-lg p-2 ${stat.bg}`}>
                  <Icon size={19} className={stat.color} />
                </div>
              </div>

              <h2 className="mt-4 text-3xl font-bold text-gray-900">
                {isLoading ? "..." : isError ? "—" : stat.value}
              </h2>
            </div>
          );
        })}
      </section>

      {/* User Directory */}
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
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={isFetching ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col gap-3 border-b border-gray-100 p-5 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email..."
              className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm text-gray-700 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-600 outline-none focus:border-[#14532D]"
          >
            <option value="All">All Roles</option>
            {roles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-600 outline-none focus:border-[#14532D]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row}>
                    <td colSpan={4} className="px-6 py-4">
                      <div className="h-10 animate-pulse rounded-lg bg-gray-100" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-sm text-red-600">
                    Unable to load users.{" "}
                    {error instanceof Error ? error.message : ""}
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-sm text-gray-500">
                    No users found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-50 text-sm font-semibold text-[#14532D]">
                          {user.full_name
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {user.full_name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <select
                        value={user.role}
                        onChange={(event) =>
                          handleRoleChange(
                            user.id,
                            user.role,
                            event.target.value as UserRoleUpdate["role"],
                          )
                        }
                        disabled={updateUserRole.isPending}
                        aria-label={`Change role for ${user.full_name}`}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none transition focus:border-[#14532D] focus:ring-2 focus:ring-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                        user.is_active
                          ? "bg-green-50 text-green-700"
                          : "bg-red-50 text-red-700"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          user.is_active ? "bg-green-600" : "bg-red-600"
                        }`} />
                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleStatusChange(user.id, user.is_active)}
                        disabled={updateUserStatus.isPending}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          user.is_active
                            ? "border-red-200 text-red-600 hover:bg-red-50"
                            : "border-green-200 text-green-700 hover:bg-green-50"
                        }`}
                      >
                        {user.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!isLoading && !isError && (
          <div className="border-t border-gray-100 px-6 py-4 text-xs text-gray-500">
            Showing {filteredUsers.length} of {users.length} users
          </div>
        )}
      </section>

      {/* Create User Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Create New User
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Add a new member to your workspace.
                </p>
              </div>

              <button
                onClick={() => setShowCreateForm(false)}
                disabled={createUser.isPending}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-5 p-6">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Full Name
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  type="text"
                  value={form.full_name}
                  onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Temporary Password
                </label>
                <PasswordInput
                  required
                  minLength={8}
                  maxLength={128}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Workspace Role
                </label>
                <select
                  value={form.role}
                  onChange={(event) => setForm({
                    ...form,
                    role: event.target.value as UserCreate["role"],
                  })}
                  className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  disabled={createUser.isPending}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={createUser.isPending}
                  className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {createUser.isPending ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-gray-400">
        AgriBid WorkSphere · Internal Project Management Platform
      </p>
    </div>
  );
}
