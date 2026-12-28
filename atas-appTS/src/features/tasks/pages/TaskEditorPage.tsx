import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronDown, EllipsisVertical } from "lucide-react";
import { toast } from "react-toastify";
import { taskApi } from "@/features/tasks/api/taskApi";
import type { TaskStatus } from "@/features/tasks/types/task.types";
import { useTaskEditor } from "@/features/tasks/context/TaskEditorContext";
import { TaskActionsModal } from "@/features/tasks/components/TaskActionsModal";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import MarkdownContent from "@/components/MarkdownContent";
import { createSocket, type AppSocket, type RoomParticipant } from "@/lib/socket";

export default function TaskEditorPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { registerActiveTask, clearActiveTask } = useTaskEditor();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Pending");
  const [team, setTeam] = useState<string | null>(null);
  const [owner, setOwner] = useState(true);
  const [canEdit, setCanEdit] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<"view" | "edit">(
    params.get("new") === "true" ? "edit" : "view",
  );
  const [actions, setActions] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const socketRef = useRef<AppSocket | null>(null);
  const remoteRef = useRef(false);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    void taskApi
      .get(id)
      .then((task) => {
        if (!active) return;
        setTitle(task.title);
        setContent(task.content ?? "");
        setStatus(task.status);
        setTeam(task.team ?? null);
        setOwner(task.isOwner);
        setCanEdit(task.canEdit);
        setDirty(false);
      })
      .catch((error: unknown) => {
        if (active && !controller.signal.aborted)
          toast.error(
            error instanceof Error ? error.message : "Failed to load task.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);
  const save = useCallback(
    async (quiet = false) => {
      if (!title.trim() || !canEdit) return;
      setSaving(true);
      try {
        await taskApi.update(id, { title, content, status });
        setDirty(false);
        if (!quiet) setMode("view");
      } catch (error) {
        if (!quiet)
          toast.error(
            error instanceof Error ? error.message : "Update failed.",
          );
      } finally {
        setSaving(false);
      }
    },
    [id, title, content, status, canEdit],
  );
  const share = useCallback(
    async (teamId: string | null) => {
      try {
        const result = teamId
          ? await taskApi.share(id, teamId)
          : await taskApi.unshare(id);
        setTeam(result.task.team ?? null);
        toast.success(teamId ? "Task shared" : "Sharing stopped");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not update sharing.",
        );
      }
    },
    [id],
  );
  const remove = useCallback(async () => {
    try {
      await taskApi.delete(id);
      toast.success("Task deleted");
      navigate("/task");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setConfirm(false);
    }
  }, [id, navigate]);
  const snapshot = useCallback(
    () => ({ taskId: id, title, content, status }),
    [id, title, content, status],
  );
  const apply = useCallback((next: string) => {
    setContent(next);
    setDirty(true);
    socketRef.current?.emit("task_change", { content: next });
  }, []);
  useEffect(() => {
    if (loading || !id) return;
    setParticipants([]);
    const socket = createSocket();
    socketRef.current = socket;
    const connected = () => {
      socket.emit("join_task", id, (result) => {
        if (result?.error) toast.error(result.error);
      });
    };
    const changed = (change: {
      title?: string;
      content?: string;
      status?: string;
    }) => {
      remoteRef.current = true;
      if (change.title !== undefined) setTitle(change.title);
      if (change.content !== undefined) setContent(change.content);
      if (
        change.status === "Pending" ||
        change.status === "In Progress" ||
        change.status === "Complete"
      )
        setStatus(change.status);
      setDirty(false);
      remoteRef.current = false;
    };
    const presence = (payload: { users?: RoomParticipant[] } | null | undefined) => {
      const unique = new Map<string, RoomParticipant>();
      for (const participant of payload?.users ?? [])
        if (participant && typeof participant.id === "string") unique.set(String(participant.id), participant);
      setParticipants([...unique.values()]);
    };
    socket.on("connect", connected);
    socket.on("task_presence", presence);
    socket.on("task_change", changed);
    if (socket.connected) connected();
    return () => {
      socket.off("connect", connected);
      socket.off("task_presence", presence);
      socket.off("task_change", changed);
      socket.emit("task_editing", false);
      socket.emit("leave_task", id);
      socketRef.current = null;
    };
  }, [loading, id]);
  useEffect(() => {
    if (!dirty || loading || mode !== "edit" || !canEdit) return;
    const timer = window.setTimeout(() => {
      void save(true);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [dirty, loading, mode, canEdit, save]);
  useEffect(() => {
    if (!loading) {
      registerActiveTask({ getSnapshot: snapshot, applyContent: apply });
      return clearActiveTask;
    }
  }, [loading, registerActiveTask, clearActiveTask, snapshot, apply]);
  if (loading) return <p className="text-sm text-secondary">Loading task…</p>;
  return (
    <div className="flex h-full flex-col gap-4 text-primary">
      <Modal
        title="Delete task"
        content={`Are you sure you want to delete “${title}”? This can't be undone.`}
        display={confirm}
        onConfirm={() => void remove()}
        onCancel={() => setConfirm(false)}
        confirmLabel="Delete"
      />
      <TaskActionsModal
        display={actions}
        onClose={() => setActions(false)}
        isOwner={owner}
        currentTeamId={team}
        onShare={share}
        onDeleteRequest={() => setConfirm(true)}
      />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate("/task")}
            className="text-sm text-secondary hover:text-primary"
          >
            ← Back to tasks
          </button>
          <span className="flex items-center gap-1.5 text-xs text-secondary" aria-live="polite">
            <span className="size-1.5 rounded-full bg-brand" />
            {participants.length} in room
          </span>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setMode("view")}>
            View
          </Button>
          {canEdit && (
            <Button variant="secondary" onClick={() => setMode("edit")}>
              Edit
            </Button>
          )}
          {owner && (
            <button
              aria-label="More actions"
              onClick={() => setActions(true)}
              className="rounded-lg border border-divider p-2 text-secondary"
            >
              <EllipsisVertical size={18} />
            </button>
          )}
          {mode === "edit" && canEdit && (
            <Button
              disabled={saving || !title.trim()}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : dirty ? "Save" : "Saved"}
            </Button>
          )}
        </div>
      </header>
      {mode === "view" ? (
        <article className="mx-auto w-full max-w-3xl">
          <div className="mb-5 flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{title}</h1>
            <span className="text-sm text-secondary">{status}</span>
          </div>
          <MarkdownContent className="text-base">{content}</MarkdownContent>
        </article>
      ) : (
        <>
          <div className="flex gap-3">
            <input
              value={title}
              maxLength={150}
              onChange={(event) => {
                setTitle(event.target.value);
                setDirty(true);
                if (!remoteRef.current)
                  socketRef.current?.emit("task_change", {
                    title: event.target.value,
                  });
              }}
              placeholder="Untitled task"
              className="min-w-0 flex-1 border-b border-divider bg-transparent pb-2 text-xl outline-none focus:border-brand"
            />
            <label className="relative">
              <select
                value={status}
                onChange={(event) => {
                  const next = event.target.value as TaskStatus;
                  setStatus(next);
                  setDirty(true);
                  socketRef.current?.emit("task_change", { status: next });
                }}
                className="appearance-none rounded-lg border border-divider bg-input py-2 pl-3 pr-8 text-sm"
              >
                <option>Pending</option>
                <option>In Progress</option>
                <option>Complete</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-4 w-4" />
            </label>
          </div>
          <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
            <textarea
              value={content}
              onFocus={() => socketRef.current?.emit("task_editing", true)}
              onBlur={() => socketRef.current?.emit("task_editing", false)}
              onChange={(event) => {
                setContent(event.target.value);
                setDirty(true);
                if (!remoteRef.current)
                  socketRef.current?.emit("task_change", {
                    content: event.target.value,
                  });
              }}
              placeholder="Start writing…"
              className="min-h-64 resize-none rounded-xl border border-divider bg-input p-4 font-mono text-sm outline-none focus:border-brand"
            />
            <div className="min-h-64 overflow-auto rounded-xl border border-divider bg-main p-4">
              <MarkdownContent>{content}</MarkdownContent>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
