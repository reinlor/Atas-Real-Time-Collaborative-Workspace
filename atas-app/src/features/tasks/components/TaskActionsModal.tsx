import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { taskTeamsApi, type TaskTeam } from "@/features/tasks/api/taskTeamsApi";
import { Button } from "@/components/ui/Button";

interface Props {
  display: boolean;
  onClose: () => void;
  isOwner: boolean;
  currentTeamId: string | null;
  onShare: (id: string | null) => Promise<void>;
  onDeleteRequest: () => void;
}
export function TaskActionsModal({
  display,
  onClose,
  isOwner,
  currentTeamId,
  onShare,
  onDeleteRequest,
}: Props) {
  const [showTeams, setShowTeams] = useState(false);
  const [teams, setTeams] = useState<TaskTeam[] | null>(null);
  useEffect(() => {
    if (!display) {
      setShowTeams(false);
      setTeams(null);
    }
  }, [display]);
  useEffect(() => {
    if (!display || !showTeams) return;
    let cancelled = false;
    void taskTeamsApi
      .list()
      .then((result) => {
        if (!cancelled) setTeams(result.teams ?? []);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load your teams.",
          );
          setTeams([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [display, showTeams]);
  if (!display) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="w-full max-w-sm rounded-2xl border border-divider bg-input p-5 text-primary shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Task actions"
      >
        {showTeams ? (
          <>
            <div className="mb-3 flex justify-between">
              <h2 className="text-sm font-semibold">Share with a team</h2>
              <button
                onClick={() => setShowTeams(false)}
                className="text-accent-color"
              >
                Back
              </button>
            </div>
            {teams === null ? (
              <p className="text-sm text-secondary">Loading teams…</p>
            ) : teams.length ? (
              <div className="space-y-1">
                {teams.map((team) => (
                  <button
                    key={team._id}
                    onClick={() => {
                      void onShare(team._id);
                      onClose();
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${team._id === currentTeamId ? "border-brand/30 bg-brand/10 text-brand" : "border-transparent hover:bg-main"}`}
                  >
                    {team.name}
                    {team._id === currentTeamId && " · Shared"}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-secondary">
                You don't have any teams yet.
              </p>
            )}
            {currentTeamId && (
              <button
                onClick={() => {
                  void onShare(null);
                  onClose();
                }}
                className="mt-3 w-full text-sm text-danger"
              >
                Stop sharing
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-2">
            {isOwner && (
              <>
                <Button variant="secondary" onClick={() => setShowTeams(true)}>
                  Share
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onDeleteRequest();
                  }}
                >
                  Delete
                </Button>
              </>
            )}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
