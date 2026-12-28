import { useEffect, useMemo, useState } from "react";
import { FileText, RotateCcwClock, Users } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { activityApi } from "../api/activityApi";
import type { Activity } from "../types/activity.types";

const TYPE_ICON: Record<string, typeof FileText> = {
  task_created: FileText,
  task_updated: FileText,
  task_completed: FileText,
  task_deleted: FileText,
  task_shared: Users,
  task_unshared: Users,
  role_changed: Users,
  member_added: Users,
  team_created: Users,
  board_created: FileText,
  board_updated: FileText,
  board_column_added: FileText,
  board_column_renamed: FileText,
  board_card_added: FileText,
  board_card_moved: FileText,
};

function formatDateLabel(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

export function ActivityLogPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void activityApi
      .list()
      .then((response) => {
        if (active) setEntries(response.activities ?? []);
      })
      .catch((err: unknown) => {
        if (active)
          setError(
            (err as { response?: { data?: { message?: string } } }).response
              ?.data?.message || "Failed to load activity.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = useMemo(() => {
    const sorted = [...entries].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const grouped: { label: string; items: Activity[] }[] = [];
    for (const entry of sorted) {
      const label = formatDateLabel(entry.createdAt);
      const existing = grouped.find((group) => group.label === label);
      if (existing) existing.items.push(entry);
      else grouped.push({ label, items: [entry] });
    }
    return grouped;
  }, [entries]);

  if (isLoading)
    return <p className="text-secondary text-sm">Loading activity�</p>;
  if (error) return <p className="text-danger text-sm">{error}</p>;
  if (!groups.length)
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 max-w-sm mx-auto">
        <div className="w-12 h-12 rounded-full bg-input border border-divider flex items-center justify-center mb-4">
          <RotateCcwClock className="w-5 h-5 text-accent-color" />
        </div>
        <h2 className="text-primary font-medium">No activity yet</h2>
        <p className="text-secondary text-sm mt-1">
          Changes across your tasks, boards, and teams will show up here.
        </p>
      </div>
    );

  return (
    <div className="w-full max-w-2xl">
      <h1 className="text-xl font-semibold text-primary mb-1">Activity log</h1>
      <p className="text-secondary text-sm mb-8">
        A running history of what's changed across your tasks, boards, and
        teams.
      </p>
      <div className="space-y-8">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-medium uppercase tracking-widest text-accent-color mb-3">
              {group.label}
            </p>
            <div className="relative pl-5 border-l border-divider space-y-5 sm:pl-6">
              {group.items.map((entry) => {
                const Icon = TYPE_ICON[entry.type] ?? RotateCcwClock;
                const actorId =
                  typeof entry.actorId === "string"
                    ? entry.actorId
                    : entry.actorId?._id;
                const isActor = actorId === user?._id;
                const actorName =
                  typeof entry.actorId === "string"
                    ? "Someone"
                    : entry.actorId?.username || "Someone";
                return (
                  <div key={entry._id} className="relative">
                    <span className="absolute -left-6.25 top-0.5 w-4 h-4 rounded-full bg-input border-2 border-brand flex items-center justify-center sm:-left-7.25">
                      <Icon className="w-2 h-2 text-brand" strokeWidth={2.5} />
                    </span>
                    <p className="text-sm text-primary">
                      {isActor
                        ? `You ${entry.text}`
                        : `${actorName} ${entry.text}`}
                    </p>
                    <p className="text-xs text-accent-color mt-0.5">
                      {new Date(entry.createdAt).toLocaleTimeString(undefined, {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
