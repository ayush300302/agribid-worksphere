"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Download,
  ShieldAlert,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { useCreateUser, useUsers } from "@/components/hooks/use-users";
import { CreateUserModal } from "@/components/users/create-user-modal";
import { EditUserModal } from "@/components/users/edit-user-modal";
import { ImportUsersModal } from "@/components/users/import-users-modal";
import { UsersTable } from "@/components/users/users-table";
import { ViewUserModal } from "@/components/users/view-user-modal";
import {
  createUserSchema,
  editUserSchema,
  type CreateUserFormValues,
  type EditUserFormValues,
} from "@/schemas/user-management.schema";
import { userManagementService } from "@/services/user-management.service";
import type {
  AccountStatus,
  ExcelConfirmResponse,
  ExcelPreviewResponse,
  User,
  UserDetail,
  UserRole,
  UserSortBy,
} from "@/types/user-management.types";

const PAGE_SIZE = 10;

function extractDetail(err: unknown, fallback: string): string {
  return typeof err === "object" &&
    err !== null &&
    "response" in err &&
    typeof err.response === "object" &&
    err.response !== null &&
    "data" in err.response &&
    typeof err.response.data === "object" &&
    err.response.data !== null &&
    "detail" in err.response.data
    ? String(err.response.data.detail)
    : fallback;
}

function getEffectiveStatus(user: User): string {
  return user.account_status || (user.is_active ? "Active" : "Inactive");
}

export function UsersContainer() {
  const queryClient = useQueryClient();
  const { user, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === "Admin";

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState<UserSortBy>("name");
  const [page, setPage] = useState(1);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createFormError, setCreateFormError] = useState("");
  const [actionError, setActionError] = useState("");

  // View modal state
  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [viewDetail, setViewDetail] = useState<UserDetail | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [isResendingInvite, setIsResendingInvite] = useState(false);
  const [devInviteUrl, setDevInviteUrl] = useState<string | null>(null);

  // Edit modal state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editFormError, setEditFormError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Import Excel modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreview, setImportPreview] =
    useState<ExcelPreviewResponse | null>(null);
  const [importResult, setImportResult] =
    useState<ExcelConfirmResponse | null>(null);
  const [importError, setImportError] = useState("");
  const [isPreviewingImport, setIsPreviewingImport] = useState(false);
  const [isConfirmingImport, setIsConfirmingImport] = useState(false);
  const [sendInvitesOnImport, setSendInvitesOnImport] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const {
    data: users = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useUsers(isAdmin);

  const createUser = useCreateUser();

  const createForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    mode: "onChange",
    defaultValues: {
      full_name: "",
      email: "",
      role: "Developer",
    },
  });

  const editForm = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
    mode: "onChange",
    defaultValues: {
      full_name: "",
      email: "",
      role: "Developer",
      account_status: "Active",
    },
  });

  const filteredAndSortedUsers = useMemo(() => {
    const searchText = search.trim().toLowerCase();
    const filtered = users.filter((u) => {
      const status = getEffectiveStatus(u);
      const matchesSearch =
        !searchText ||
        u.full_name.toLowerCase().includes(searchText) ||
        u.email.toLowerCase().includes(searchText);
      const matchesRole = roleFilter === "All" || u.role === roleFilter;
      const matchesStatus = statusFilter === "All" || status === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "created_at") {
        return (
          new Date(b.created_at ?? 0).getTime() -
          new Date(a.created_at ?? 0).getTime()
        );
      }
      if (sortBy === "last_login") {
        return (
          new Date(b.last_login_at ?? 0).getTime() -
          new Date(a.last_login_at ?? 0).getTime()
        );
      }
      return a.full_name.localeCompare(b.full_name);
    });
  }, [users, search, roleFilter, statusFilter, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedUsers.length / PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedUsers = filteredAndSortedUsers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const activeUsers = users.filter(
    (u) => getEffectiveStatus(u) === "Active",
  ).length;
  const inactiveUsers = users.filter(
    (u) => getEffectiveStatus(u) === "Inactive",
  ).length;
  const pendingUsers = users.filter(
    (u) => getEffectiveStatus(u) === "Pending",
  ).length;

  const onCreateSubmit = createForm.handleSubmit(async (values) => {
    setCreateFormError("");
    try {
      await createUser.mutateAsync(values);
      createForm.reset();
      setShowCreateForm(false);
      toast.success("User created successfully.");
    } catch (err) {
      setCreateFormError(
        extractDetail(err, "Unable to create user. Please try again."),
      );
    }
  });

  async function handleOpenView(target: User) {
    setViewingUser(target);
    setViewDetail(null);
    setDevInviteUrl(null);
    setViewLoading(true);
    try {
      const detail = await userManagementService.getUserDetail(target.id);
      setViewDetail(detail);
    } catch (err) {
      toast.error(extractDetail(err, "Failed to load user details."));
      setViewingUser(null);
    } finally {
      setViewLoading(false);
    }
  }

  async function handleResendInvite(userId: number) {
    setIsResendingInvite(true);
    try {
      const res = await userManagementService.resendInvite(userId);
      toast.success(res.message);
      setDevInviteUrl(res.invite_url);
    } catch (err) {
      toast.error(extractDetail(err, "Failed to resend invitation."));
    } finally {
      setIsResendingInvite(false);
    }
  }

  function handleOpenEdit(target: User) {
    setEditingUser(target);
    setEditFormError("");
    const status = getEffectiveStatus(target) as AccountStatus;
    editForm.reset({
      full_name: target.full_name,
      email: target.email,
      role: target.role as UserRole,
      account_status: status,
    });
  }

  const onEditSubmit = editForm.handleSubmit(async (values) => {
    if (!editingUser) return;
    setEditFormError("");
    setIsSavingEdit(true);
    try {
      await userManagementService.updateUser(editingUser.id, {
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        role: values.role,
        account_status: values.account_status,
      });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User updated successfully.");
      setEditingUser(null);
    } catch (err) {
      setEditFormError(
        extractDetail(err, "Unable to update user. Please try again."),
      );
    } finally {
      setIsSavingEdit(false);
    }
  });

  async function handleSelectImportFile(file: File) {
    setImportError("");
    setImportResult(null);
    setIsPreviewingImport(true);
    try {
      const preview = await userManagementService.previewImportExcel(file);
      setImportPreview(preview);
    } catch (err) {
      setImportError(
        extractDetail(err, "Failed to parse and validate the Excel workbook."),
      );
    } finally {
      setIsPreviewingImport(false);
    }
  }

  async function handleConfirmImport() {
    if (!importPreview) return;
    setImportError("");
    setIsConfirmingImport(true);
    try {
      const result = await userManagementService.confirmImportExcel(
        importPreview.rows,
        sendInvitesOnImport,
      );
      setImportResult(result);
      setImportPreview(null);
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(
        `Import complete: ${result.created_count} created, ${result.updated_count} updated.`,
      );
    } catch (err) {
      setImportError(
        extractDetail(err, "Failed to apply user import. Changes rolled back."),
      );
    } finally {
      setIsConfirmingImport(false);
    }
  }

  async function handleExportExcel() {
    setIsExporting(true);
    setActionError("");
    try {
      const blob = await userManagementService.exportUsersExcel();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "worksphere_users.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Excel workbook downloaded.");
    } catch (err) {
      setActionError(
        extractDetail(err, "Failed to download Excel workbook."),
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handleCopyInvite(url: string) {
    void navigator.clipboard.writeText(url);
    toast.success("Invitation link copied to clipboard.");
  }

  if (isAuthLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-gray-500">Checking permissions...</p>
      </div>
    );
  }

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
            You do not have permission to access User Management. Please contact
            your administrator if you need access.
          </p>
          <p className="mt-5 text-xs font-medium text-gray-400">
            Error 403 · Forbidden
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#14532D]">Administration</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            User Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage workspace users, invitations, roles, and Excel import/export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 shadow-xs transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            <Download size={16} />
            {isExporting ? "Downloading..." : "Download Excel"}
          </button>

          <button
            type="button"
            onClick={() => {
              setImportPreview(null);
              setImportResult(null);
              setImportError("");
              setShowImportModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm font-medium text-[#14532D] transition-colors hover:bg-green-100"
          >
            <Upload size={16} />
            Upload Excel
          </button>

          <button
            type="button"
            onClick={() => {
              createForm.reset();
              setCreateFormError("");
              setShowCreateForm(true);
            }}
            className="flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800"
          >
            <UserPlus size={17} />
            Create User
          </button>
        </div>
      </section>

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
            color: "text-red-700",
            bg: "bg-red-50",
          },
          {
            label: "Pending Invitations",
            value: pendingUsers,
            icon: Clock,
            color: "text-amber-700",
            bg: "bg-amber-50",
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
              <h2 className="mt-3 text-3xl font-bold text-gray-900">
                {isLoading ? "..." : isError ? "—" : stat.value}
              </h2>
            </div>
          );
        })}
      </section>

      <UsersTable
        users={paginatedUsers}
        totalCount={filteredAndSortedUsers.length}
        page={currentPage}
        totalPages={totalPages}
        isLoading={isLoading}
        isError={isError}
        error={error}
        isFetching={isFetching}
        search={search}
        roleFilter={roleFilter}
        statusFilter={statusFilter}
        sortBy={sortBy}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onRoleFilterChange={(val) => {
          setRoleFilter(val);
          setPage(1);
        }}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        onSortChange={setSortBy}
        onPageChange={setPage}
        onRefresh={() => refetch()}
        onViewUser={handleOpenView}
        onEditUser={handleOpenEdit}
      />

      {showCreateForm && (
        <CreateUserModal
          register={createForm.register}
          errors={createForm.formState.errors}
          formError={createFormError}
          isPending={createUser.isPending}
          isValid={createForm.formState.isValid}
          onClose={() => setShowCreateForm(false)}
          onSubmit={onCreateSubmit}
        />
      )}

      {viewingUser && (
        <ViewUserModal
          detail={viewDetail}
          isLoading={viewLoading}
          isResending={isResendingInvite}
          devInviteUrl={devInviteUrl}
          onResendInvite={handleResendInvite}
          onCopyInvite={handleCopyInvite}
          onClose={() => {
            setViewingUser(null);
            setViewDetail(null);
            setDevInviteUrl(null);
          }}
        />
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          register={editForm.register}
          errors={editForm.formState.errors}
          formError={editFormError}
          isPending={isSavingEdit}
          isValid={editForm.formState.isValid}
          onClose={() => setEditingUser(null)}
          onSubmit={onEditSubmit}
        />
      )}

      {showImportModal && (
        <ImportUsersModal
          preview={importPreview}
          result={importResult}
          sendInvites={sendInvitesOnImport}
          isPreviewing={isPreviewingImport}
          isConfirming={isConfirmingImport}
          error={importError}
          onToggleSendInvites={setSendInvitesOnImport}
          onSelectFile={handleSelectImportFile}
          onConfirm={handleConfirmImport}
          onReset={() => {
            setImportPreview(null);
            setImportResult(null);
            setImportError("");
          }}
          onCopyInvite={handleCopyInvite}
          onClose={() => {
            setShowImportModal(false);
            setImportPreview(null);
            setImportResult(null);
            setImportError("");
          }}
        />
      )}
    </div>
  );
}
