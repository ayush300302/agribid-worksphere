"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProjectMembers } from "@/components/hooks/use-projects";
import { useUpdateTicket } from "@/components/hooks/use-ticket-mutations";
import {
  extractApiErrorMessage,
  getStatusBadgeClasses,
} from "@/components/tickets/ticket-badges";
import type { Ticket, TicketStatus } from "@/lib/api/tickets";

const ADMIN_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  Backlog: ["To Do", "Cancelled"],
  "To Do": ["Backlog", "In Progress", "Blocked", "Cancelled"],
  "In Progress": ["To Do", "In Review", "Blocked", "Cancelled"],
  "In Review": ["In Progress", "Testing", "Blocked", "Cancelled"],
  Testing: ["Done", "In Progress", "Reopened", "Blocked", "Cancelled"],
  Blocked: ["To Do", "In Progress", "Testing", "Cancelled"],
  Done: ["Reopened"],
  Reopened: ["To Do", "In Progress", "Cancelled"],
  Cancelled: ["Backlog", "To Do", "Reopened"],
};

const PROJECT_MANAGER_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  Backlog: ["To Do", "Cancelled"],
  "To Do": ["Backlog", "In Progress", "Blocked", "Cancelled"],
  "In Progress": ["To Do", "In Review", "Blocked", "Cancelled"],
  "In Review": ["Testing", "In Progress", "Blocked", "Cancelled"],
  Testing: ["In Progress", "Reopened", "Blocked", "Cancelled"],
  Blocked: ["To Do", "In Progress", "Testing", "Cancelled"],
  Done: ["Reopened"],
  Reopened: ["To Do", "In Progress", "Cancelled"],
  Cancelled: ["Backlog", "To Do", "Reopened"],
};

const DEVELOPER_TRANSITIONS: Partial<Record<TicketStatus, TicketStatus[]>> = {
  "To Do": ["In Progress", "Blocked"],
  "In Progress": ["In Review", "Blocked"],
  Blocked: ["In Progress"],
  Reopened: ["In Progress", "Blocked"],
};

const TESTER_TRANSITIONS: Partial<Record<TicketStatus, TicketStatus[]>> = {
  Testing: ["Done", "In Progress", "Reopened", "Blocked"],
  Blocked: ["Testing"],
  Done: ["Reopened"],
};

function getButtonVariantClasses(targetStatus: TicketStatus): string {
  switch (targetStatus) {
    case "Done":
      return "border-green-600 bg-[#14532D] text-white hover:bg-[#166534]";
    case "In Progress":
    case "In Review":
    case "Testing":
      return "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100";
    case "Blocked":
      return "border-red-200 bg-red-50 text-red-700 hover:bg-red-100";
    case "Reopened":
      return "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100";
    case "Cancelled":
      return "border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-200";
    case "To Do":
    case "Backlog":
    default:
      return "border-gray-200 bg-white text-gray-800 hover:bg-gray-50";
  }
}

interface TicketWorkflowControlsProps {
  ticket: Ticket;
  onSuccessMessage?: (message: string) => void;
  onErrorMessage?: (message: string) => void;
}

export function TicketWorkflowControls({
  ticket,
  onSuccessMessage,
  onErrorMessage,
}: TicketWorkflowControlsProps) {
  const { data: currentUser } = useCurrentUser();
  const role = currentUser?.role ?? "";
  const isAdmin = role === "Admin";
  const isPM = role === "Project Manager";
  const isAdminOrPM = isAdmin || isPM;
  const isDeveloper = role === "Developer";
  const isTester = role === "Tester";

  const updateTicket = useUpdateTicket();
  const [pendingStatus, setPendingStatus] = useState<TicketStatus | null>(null);
  const [savingAssignments, setSavingAssignments] = useState(false);

  const initialAssigneeId = ticket.assignee_id
    ? String(ticket.assignee_id)
    : "";
  const initialTesterId = ticket.tester_id ? String(ticket.tester_id) : "";

  const [draftAssigneeId, setDraftAssigneeId] = useState<string | null>(null);
  const [draftTesterId, setDraftTesterId] = useState<string | null>(null);

  const selectedAssigneeId = draftAssigneeId ?? initialAssigneeId;
  const selectedTesterId = draftTesterId ?? initialTesterId;

  const hasAssignmentChanges =
    selectedAssigneeId !== initialAssigneeId ||
    selectedTesterId !== initialTesterId;

  const { data: projectMembers = [], isLoading: membersLoading } =
    useProjectMembers(isAdminOrPM ? ticket.project_id : 0);

  const developers = useMemo(
    () =>
      projectMembers.filter(
        (member) => member.left_at === null && member.role === "Developer",
      ),
    [projectMembers],
  );

  const testers = useMemo(
    () =>
      projectMembers.filter(
        (member) => member.left_at === null && member.role === "Tester",
      ),
    [projectMembers],
  );

  const isAssignedDeveloper =
    isDeveloper &&
    Boolean(currentUser?.id) &&
    ticket.assignee_id === currentUser?.id;
  const isAssignedTester =
    isTester &&
    Boolean(currentUser?.id) &&
    ticket.tester_id === currentUser?.id;

  const allowedNextStatuses = useMemo<TicketStatus[]>(() => {
    if (ticket.is_deleted) return [];
    if (isAdmin) return ADMIN_TRANSITIONS[ticket.status] ?? [];
    if (isPM) return PROJECT_MANAGER_TRANSITIONS[ticket.status] ?? [];
    if (isAssignedDeveloper) return DEVELOPER_TRANSITIONS[ticket.status] ?? [];
    if (isAssignedTester) return TESTER_TRANSITIONS[ticket.status] ?? [];
    return [];
  }, [
    ticket.is_deleted,
    ticket.status,
    isAdmin,
    isPM,
    isAssignedDeveloper,
    isAssignedTester,
  ]);

  async function handleStatusTransition(nextStatus: TicketStatus) {
    setPendingStatus(nextStatus);
    onErrorMessage?.("");
    onSuccessMessage?.("");

    try {
      const updated = await updateTicket.mutateAsync({
        ticketId: ticket.id,
        data: { status: nextStatus },
      });
      onSuccessMessage?.(
        `Status updated to ${updated.status} for ${updated.ticket_key}.`,
      );
    } catch (error) {
      onErrorMessage?.(
        extractApiErrorMessage(error, "Failed to update ticket status."),
      );
    } finally {
      setPendingStatus(null);
    }
  }

  async function handleSaveAssignments() {
    if (!isAdminOrPM || !hasAssignmentChanges) return;

    setSavingAssignments(true);
    onErrorMessage?.("");
    onSuccessMessage?.("");

    try {
      const updated = await updateTicket.mutateAsync({
        ticketId: ticket.id,
        data: {
          assignee_id: selectedAssigneeId ? Number(selectedAssigneeId) : null,
          tester_id: selectedTesterId ? Number(selectedTesterId) : null,
        },
      });
      setDraftAssigneeId(null);
      setDraftTesterId(null);
      onSuccessMessage?.(`Assignments saved for ${updated.ticket_key}.`);
    } catch (error) {
      onErrorMessage?.(
        extractApiErrorMessage(error, "Failed to update ticket assignments."),
      );
    } finally {
      setSavingAssignments(false);
    }
  }

  const blockedReason = useMemo(() => {
    if (ticket.is_deleted) {
      return "Restore this archived ticket to resume workflow transitions.";
    }
    if (isDeveloper && !isAssignedDeveloper) {
      return "Only the assigned Developer can transition this ticket.";
    }
    if (isTester && !isAssignedTester) {
      return "Only the assigned Tester can transition QA status on this ticket.";
    }
    if (isPM && ticket.status === "Testing") {
      return "QA verification: the assigned Tester (or an Admin) marks this ticket Done.";
    }
    if (allowedNextStatuses.length === 0) {
      return "No further workflow actions are available for your role from this status.";
    }
    return "";
  }, [
    ticket.is_deleted,
    ticket.status,
    isDeveloper,
    isAssignedDeveloper,
    isTester,
    isAssignedTester,
    isPM,
    allowedNextStatuses.length,
  ]);

  return (
    <div className="space-y-4">
      {/* Workflow Transition Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Workflow Status</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Move this ticket to the next stage permitted for your role.
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getStatusBadgeClasses(
              ticket.status,
            )}`}
          >
            {ticket.status}
          </span>
        </div>

        {allowedNextStatuses.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {allowedNextStatuses.map((nextStatus) => {
              const isBusy = pendingStatus === nextStatus;
              const disabled = pendingStatus !== null || savingAssignments;

              return (
                <button
                  key={nextStatus}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleStatusTransition(nextStatus)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${getButtonVariantClasses(
                    nextStatus,
                  )}`}
                >
                  {isBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : nextStatus === "Done" ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <ArrowRight size={14} />
                  )}
                  {nextStatus}
                </button>
              );
            })}
          </div>
        )}

        {blockedReason && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-gray-400" />
            <span>{blockedReason}</span>
          </div>
        )}
      </div>

      {/* PM / Admin Assignment Card */}
      {isAdminOrPM && !ticket.is_deleted && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <UserCheck size={16} className="text-[#14532D]" />
            <h2 className="text-sm font-bold text-gray-900">Team Assignment</h2>
          </div>
          <p className="mt-0.5 text-xs text-gray-500">
            Assign or reassign the Developer and QA Tester from this project.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Assignee (Developer)
              </label>
              <select
                disabled={membersLoading || savingAssignments}
                value={selectedAssigneeId}
                onChange={(event) => setDraftAssigneeId(event.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
              >
                <option value="">
                  {membersLoading ? "Loading project members..." : "Unassigned"}
                </option>
                {developers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.user_name || `User #${member.user_id}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Tester / QA
              </label>
              <select
                disabled={membersLoading || savingAssignments}
                value={selectedTesterId}
                onChange={(event) => setDraftTesterId(event.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#14532D] disabled:bg-gray-50"
              >
                <option value="">
                  {membersLoading ? "Loading project members..." : "Unassigned"}
                </option>
                {testers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.user_name || `User #${member.user_id}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {hasAssignmentChanges && (
                <button
                  type="button"
                  disabled={savingAssignments}
                  onClick={() => {
                    setDraftAssigneeId(null);
                    setDraftTesterId(null);
                  }}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                disabled={!hasAssignmentChanges || savingAssignments}
                onClick={handleSaveAssignments}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingAssignments && (
                  <Loader2 size={13} className="animate-spin" />
                )}
                Save Assignments
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
