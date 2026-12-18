"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  AtSign,
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react";

import { useCurrentUser } from "@/components/hooks/use-current-user";
import { useProject, useProjectMembers } from "@/components/hooks/use-projects";
import { useTicketComments } from "@/components/hooks/use-tickets";
import {
  useCreateTicketComment,
  useDeleteTicketComment,
  useUpdateTicketComment,
} from "@/components/hooks/use-ticket-mutations";
import { extractApiErrorMessage } from "@/components/tickets/ticket-badges";
import type { TicketComment } from "@/lib/api/ticket-comments";

interface TicketCommentsPanelProps {
  ticketId: number;
  projectId: number;
  isDeleted?: boolean;
}

function formatCommentTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TicketCommentsPanel({
  ticketId,
  projectId,
  isDeleted = false,
}: TicketCommentsPanelProps) {
  const { data: currentUser } = useCurrentUser();
  const currentUserId = currentUser?.id;
  const role = currentUser?.role ?? "";
  const isAdminOrPM = role === "Admin" || role === "Project Manager";
  const canWriteComments = !isDeleted && role !== "Viewer" && Boolean(role);

  const {
    data: comments = [],
    isLoading,
    isError,
    error,
  } = useTicketComments(ticketId);

  const { data: projectMembers = [] } = useProjectMembers(projectId);
  const { data: projectDetail } = useProject(projectId);
  const createComment = useCreateTicketComment(ticketId);
  const updateComment = useUpdateTicketComment(ticketId);
  const deleteComment = useDeleteTicketComment(ticketId);

  // Main composer state
  const [newContent, setNewContent] = useState("");
  const [newMentionIds, setNewMentionIds] = useState<number[]>([]);
  const [showNewMentions, setShowNewMentions] = useState(false);

  // Reply composer state
  const [replyParentId, setReplyParentId] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replyMentionIds, setReplyMentionIds] = useState<number[]>([]);
  const [showReplyMentions, setShowReplyMentions] = useState(false);

  // Edit & Delete state
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");

  const pmId = projectDetail?.project_manager_id;
  const pmName = projectDetail?.project_manager_name;

  const activeMembers = useMemo(() => {
    const list = projectMembers.filter(
      (member) => !member.left_at && member.user_id !== currentUserId,
    );
    if (
      pmId &&
      pmId !== currentUserId &&
      !list.some((member) => member.user_id === pmId)
    ) {
      list.unshift({
        id: -pmId,
        project_id: projectId,
        user_id: pmId,
        user_name: pmName || `PM #${pmId}`,
        email: "",
        role: "Project Manager",
        can_create_tickets: true,
        joined_at: "",
        left_at: null,
      });
    }
    return list;
  }, [projectMembers, pmId, pmName, projectId, currentUserId]);

  const memberNameMap = useMemo(() => {
    const map = new Map<number, string>();
    projectMembers.forEach((member) => {
      map.set(
        member.user_id,
        member.user_name || member.email || `User #${member.user_id}`,
      );
    });
    if (pmId && !map.has(pmId)) {
      map.set(pmId, pmName || `PM #${pmId}`);
    }
    return map;
  }, [projectMembers, pmId, pmName]);

  // Group into top-level comments + child replies
  const { rootComments, repliesByParent } = useMemo(() => {
    const sorted = [...comments].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    const roots: TicketComment[] = [];
    const replyMap = new Map<number, TicketComment[]>();

    sorted.forEach((comment) => {
      if (comment.parent_comment_id === null) {
        roots.push(comment);
      } else {
        const list = replyMap.get(comment.parent_comment_id) ?? [];
        list.push(comment);
        replyMap.set(comment.parent_comment_id, list);
      }
    });

    return { rootComments: roots, repliesByParent: replyMap };
  }, [comments]);

  function addMentionToComposer(
    userId: number,
    userName: string,
    mode: "new" | "reply",
  ) {
    if (mode === "new") {
      if (!newMentionIds.includes(userId)) {
        setNewMentionIds((prev) => [...prev, userId]);
      }
      const tag = `@${userName}`;
      if (!newContent.includes(tag)) {
        setNewContent((prev) =>
          prev.trimEnd() ? `${prev.trimEnd()} ${tag} ` : `${tag} `,
        );
      }
      return;
    }

    if (!replyMentionIds.includes(userId)) {
      setReplyMentionIds((prev) => [...prev, userId]);
    }
    const tag = `@${userName}`;
    if (!replyContent.includes(tag)) {
      setReplyContent((prev) =>
        prev.trimEnd() ? `${prev.trimEnd()} ${tag} ` : `${tag} `,
      );
    }
  }

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed || !canWriteComments) return;

    setActionError("");
    try {
      await createComment.mutateAsync({
        content: trimmed,
        parent_comment_id: null,
        mention_user_ids: newMentionIds,
      });
      setNewContent("");
      setNewMentionIds([]);
      setShowNewMentions(false);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, "Failed to post comment."));
    }
  }

  async function handleReplySubmit(event: FormEvent, parentId: number) {
    event.preventDefault();
    const trimmed = replyContent.trim();
    if (!trimmed || !canWriteComments) return;

    setActionError("");
    try {
      await createComment.mutateAsync({
        content: trimmed,
        parent_comment_id: parentId,
        mention_user_ids: replyMentionIds,
      });
      setReplyParentId(null);
      setReplyContent("");
      setReplyMentionIds([]);
      setShowReplyMentions(false);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, "Failed to post reply."));
    }
  }

  function startEditing(comment: TicketComment) {
    setActionError("");
    setConfirmDeleteId(null);
    setEditingCommentId(comment.id);
    setEditContent(comment.content);
  }

  async function handleSaveEdit(comment: TicketComment) {
    const trimmed = editContent.trim();
    if (!trimmed) return;

    setActionError("");
    try {
      await updateComment.mutateAsync({
        commentId: comment.id,
        data: {
          content: trimmed,
          mention_user_ids: comment.mentions.map((m) => m.mentioned_user_id),
        },
      });
      setEditingCommentId(null);
      setEditContent("");
    } catch (err) {
      setActionError(extractApiErrorMessage(err, "Failed to update comment."));
    }
  }

  async function handleDelete(commentId: number) {
    setActionError("");
    try {
      await deleteComment.mutateAsync(commentId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(extractApiErrorMessage(err, "Failed to delete comment."));
    }
  }

  function renderCommentCard(comment: TicketComment, isReply = false) {
    const isAuthor =
      Boolean(currentUserId) && comment.user_id === currentUserId;
    const canEdit = canWriteComments && isAuthor;
    const canDelete = !isDeleted && (isAdminOrPM || isAuthor);
    const isEditingThis = editingCommentId === comment.id;
    const isConfirmingDelete = confirmDeleteId === comment.id;

    return (
      <div
        key={comment.id}
        className={`rounded-xl border p-4 ${
          isReply
            ? "ml-6 border-gray-200 bg-gray-50/70 sm:ml-10"
            : "border-gray-200 bg-white"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-[#14532D]">
              {(comment.author_name || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gray-900">
                  {comment.author_name ||
                    comment.author_email ||
                    `User #${comment.user_id}`}
                </span>
                {comment.is_edited && (
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
                    Edited
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400">
                {formatCommentTime(comment.created_at)}
              </p>
            </div>
          </div>

          {/* Comment Action Buttons */}
          {!isEditingThis && (
            <div className="flex items-center gap-1.5">
              {!isReply && canWriteComments && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyParentId(
                      replyParentId === comment.id ? null : comment.id,
                    );
                    setReplyContent("");
                    setReplyMentionIds([]);
                    setShowReplyMentions(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-[#14532D]"
                >
                  <Reply size={13} />
                  Reply
                </button>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={() => startEditing(comment)}
                  title="Edit comment"
                  className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                >
                  <Pencil size={13} />
                </button>
              )}

              {canDelete && !isConfirmingDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(comment.id)}
                  title="Delete comment"
                  className="rounded-md p-1.5 text-red-500 hover:bg-red-50"
                >
                  <Trash2 size={13} />
                </button>
              )}

              {canDelete && isConfirmingDelete && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={deleteComment.isPending}
                    onClick={() => handleDelete(comment.id)}
                    className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {deleteComment.isPending ? "Deleting..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Body or Inline Edit Box */}
        {isEditingThis ? (
          <div className="mt-3 space-y-2">
            <textarea
              rows={3}
              value={editContent}
              onChange={(event) => setEditContent(event.target.value)}
              className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#14532D]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={updateComment.isPending}
                onClick={() => {
                  setEditingCommentId(null);
                  setEditContent("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                <X size={13} />
                Cancel
              </button>
              <button
                type="button"
                disabled={updateComment.isPending || !editContent.trim()}
                onClick={() => handleSaveEdit(comment)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {updateComment.isPending ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Check size={13} />
                )}
                Save
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
            {comment.content}
          </p>
        )}

        {/* Saved Mentions */}
        {!isEditingThis && comment.mentions.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {comment.mentions.map((mention) => (
              <span
                key={mention.id}
                className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-[#14532D]"
              >
                <AtSign size={10} />
                {mention.mentioned_user_name}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare size={17} className="text-[#14532D]" />
          <h2 className="text-sm font-bold text-gray-900">
            Comments ({comments.length})
          </h2>
        </div>
      </div>

      {actionError && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="text-red-500 hover:text-red-700"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Existing Comments Thread List */}
      <div className="mt-4 space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <Loader2 size={20} className="animate-spin text-[#14532D]" />
            <span className="ml-2 text-sm">Loading comments...</span>
          </div>
        ) : isError ? (
          <p className="py-4 text-sm text-red-600">
            {extractApiErrorMessage(error, "Unable to load comments.")}
          </p>
        ) : rootComments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center">
            <MessageSquare size={22} className="mx-auto text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">
              No comments yet. Start the discussion below.
            </p>
          </div>
        ) : (
          rootComments.map((root) => {
            const replies = repliesByParent.get(root.id) ?? [];
            const isReplyingHere = replyParentId === root.id;

            return (
              <div key={root.id} className="space-y-2.5">
                {renderCommentCard(root, false)}

                {replies.map((reply) => renderCommentCard(reply, true))}

                {isReplyingHere && canWriteComments && (
                  <form
                    onSubmit={(event) => handleReplySubmit(event, root.id)}
                    className="ml-6 space-y-2 rounded-xl border border-green-200 bg-green-50/30 p-3.5 sm:ml-10"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#14532D]">
                        Replying to{" "}
                        {root.author_name || `User #${root.user_id}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyParentId(null)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      value={replyContent}
                      onChange={(event) => setReplyContent(event.target.value)}
                      placeholder="Write a reply..."
                      className="w-full resize-y rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#14532D]"
                    />

                    {replyMentionIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {replyMentionIds.map((uid) => (
                          <span
                            key={uid}
                            className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#14532D]"
                          >
                            @{memberNameMap.get(uid) || `User #${uid}`}
                            <button
                              type="button"
                              onClick={() =>
                                setReplyMentionIds((prev) =>
                                  prev.filter((id) => id !== uid),
                                )
                              }
                            >
                              <X size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {showReplyMentions && activeMembers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 rounded-lg border border-gray-200 bg-white p-2">
                        {activeMembers.map((member) => {
                          const displayName =
                            member.user_name || `User #${member.user_id}`;
                          return (
                            <button
                              key={member.user_id}
                              type="button"
                              onClick={() =>
                                addMentionToComposer(
                                  member.user_id,
                                  displayName,
                                  "reply",
                                )
                              }
                              className="rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] text-gray-700 hover:border-[#14532D] hover:text-[#14532D]"
                            >
                              @{displayName}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowReplyMentions((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        <AtSign size={13} />
                        Mention
                      </button>

                      <button
                        type="submit"
                        disabled={
                          createComment.isPending || !replyContent.trim()
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        {createComment.isPending ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Send size={13} />
                        )}
                        Post Reply
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Main New Comment Form */}
      {canWriteComments && (
        <form
          onSubmit={handleCreateSubmit}
          className="mt-5 space-y-3 border-t border-gray-100 pt-4"
        >
          <textarea
            rows={3}
            value={newContent}
            disabled={createComment.isPending}
            onChange={(event) => setNewContent(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (newContent.trim() && !createComment.isPending) {
                  event.currentTarget.form?.requestSubmit();
                }
              }
            }}
            placeholder="Write a comment or update... (Enter to post, Shift+Enter for new line)"
            className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#14532D] focus:ring-2 focus:ring-green-100"
          />

          {newMentionIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-gray-500">
                Notifying:
              </span>
              {newMentionIds.map((uid) => (
                <span
                  key={uid}
                  className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-medium text-[#14532D]"
                >
                  @{memberNameMap.get(uid) || `User #${uid}`}
                  <button
                    type="button"
                    onClick={() =>
                      setNewMentionIds((prev) =>
                        prev.filter((id) => id !== uid),
                      )
                    }
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {showNewMentions && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-gray-500">
                Click a project member to mention:
              </p>
              {activeMembers.length === 0 ? (
                <p className="text-xs text-gray-400">
                  No other active project members to mention.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeMembers.map((member) => {
                    const displayName =
                      member.user_name || `User #${member.user_id}`;
                    return (
                      <button
                        key={member.user_id}
                        type="button"
                        onClick={() =>
                          addMentionToComposer(
                            member.user_id,
                            displayName,
                            "new",
                          )
                        }
                        className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs text-gray-700 hover:border-[#14532D] hover:text-[#14532D]"
                      >
                        @{displayName}{" "}
                        {member.role && (
                          <span className="text-[10px] text-gray-400">
                            · {member.role}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowNewMentions((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <AtSign size={14} />
              Mention Teammate
            </button>

            <button
              type="submit"
              disabled={createComment.isPending || !newContent.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {createComment.isPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} />
              )}
              Post Comment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
