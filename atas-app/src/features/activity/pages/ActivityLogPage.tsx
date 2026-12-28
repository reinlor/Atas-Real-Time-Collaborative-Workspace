import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckSquare, Columns3, FileText, FolderKanban, RotateCcwClock, Share2, Users } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { activityApi } from "../api/activityApi";
import type { Activity } from "../types/activity.types";

type Category = "All" | "Tasks" | "Boards" | "Teams";
const ACTION_ICON: Record<string, { icon: typeof FileText; tone: string }> = {
  task_created: { icon: CheckSquare, tone: "bg-success/10 text-success" },
  task_updated: { icon: FileText, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  task_completed: { icon: CheckSquare, tone: "bg-success/10 text-success" },
  task_deleted: { icon: FileText, tone: "bg-danger/10 text-danger" },
  task_shared: { icon: Share2, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  task_unshared: { icon: Share2, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  role_changed: { icon: Users, tone: "bg-accent-soft text-accent-text" },
  member_added: { icon: Users, tone: "bg-success/10 text-success" },
  team_created: { icon: Users, tone: "bg-accent-soft text-accent-text" },
  board_created: { icon: FolderKanban, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  board_updated: { icon: FolderKanban, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  board_column_added: { icon: Columns3, tone: "bg-accent-soft text-accent-text" },
  board_column_renamed: { icon: Columns3, tone: "bg-accent-soft text-accent-text" },
  board_card_added: { icon: CheckSquare, tone: "bg-success/10 text-success" },
  board_card_moved: { icon: CheckSquare, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
};
function categoryOf(type: string): Exclude<Category, "All"> | "Other" {
  if (type.startsWith("task_") || type === "share" || type === "task_shared" || type === "task_unshared") return "Tasks";
  if (type.startsWith("board_") || type.startsWith("column_") || type.startsWith("card_")) return "Boards";
  if (type.startsWith("team_") || type === "member_added" || type === "role_changed") return "Teams";
  return "Other";
}
function validDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; }
function formatDateLabel(value: string): string {
  const date = validDate(value);
  if (!date) return "Earlier";
  const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}
function relativeTime(value: string): { label: string | null; full?: string } {
  const date = validDate(value);
  if (!date) return { label: null };
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  let label: string;
  if (seconds < 60) label = "Just now";
  else if (seconds < 3600) label = `${Math.floor(seconds / 60)}m ago`;
  else if (seconds < 86400) label = `${Math.floor(seconds / 3600)}h ago`;
  else if (seconds < 604800) label = `${Math.floor(seconds / 86400)}d ago`;
  else label = date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  return { label, full: date.toLocaleString() };
}

export function ActivityLogPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<Category>("All");
  useEffect(() => {
    let active = true;
    void activityApi.list().then((response) => { if (active) setEntries(response.activities ?? []); })
      .catch((err: unknown) => { if (active) setError((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Failed to load activity."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);
  const filtered = useMemo(() => [...entries].filter((entry) => category === "All" || categoryOf(entry.type) === category).sort((a, b) => (validDate(b.createdAt)?.getTime() ?? 0) - (validDate(a.createdAt)?.getTime() ?? 0)), [entries, category]);
  const groups = useMemo(() => {
    const grouped: { label: string; items: Activity[] }[] = [];
    for (const entry of filtered) { const label = formatDateLabel(entry.createdAt); const existing = grouped.find((group) => group.label === label); if (existing) existing.items.push(entry); else grouped.push({ label, items: [entry] }); }
    return grouped;
  }, [filtered]);
  const summaryCounts = useMemo(() => ({
    Tasks: entries.filter((entry) => categoryOf(entry.type) === "Tasks").length,
    Boards: entries.filter((entry) => categoryOf(entry.type) === "Boards").length,
    Teams: entries.filter((entry) => categoryOf(entry.type) === "Teams").length,
  }), [entries]);
  const recency = useMemo(() => {
    const counts = { Today: 0, Yesterday: 0, Earlier: 0 };
    for (const entry of entries) {
      const label = formatDateLabel(entry.createdAt);
      if (label === "Today") counts.Today += 1;
      else if (label === "Yesterday") counts.Yesterday += 1;
      else counts.Earlier += 1;
    }
    return counts;
  }, [entries]);
  const latest = useMemo(() => [...entries].map((entry) => validDate(entry.createdAt)).filter((date): date is Date => date !== null).sort((a, b) => b.getTime() - a.getTime())[0] ?? null, [entries]);
  if (isLoading) return <p role="status" className="text-secondary text-sm">Loading activity…</p>;
  if (error) return <p role="alert" className="text-danger text-sm rounded-xl border border-danger/30 bg-danger/5 p-4 max-w-4xl">{error}</p>;
  return (
    <main className="mx-auto w-full max-w-7xl min-w-0 text-primary">
      <header className="mb-6"><h1 className="text-xl font-semibold text-primary mb-1">Activity log</h1><p className="text-secondary text-sm">A running history of what's changed across your tasks, boards, and teams.</p></header>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="order-1 min-w-0">
      <div className="rounded-2xl border border-divider bg-input shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider px-4 py-3 sm:px-5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter activity by category">
            {(["All", "Tasks", "Boards", "Teams"] as const).map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-main ${category === item ? "bg-brand text-main" : "text-secondary hover:bg-main hover:text-primary"}`}>{item}</button>)}
          </div>
          <p className="text-xs text-secondary tabular-nums">{filtered.length} {filtered.length === 1 ? "entry" : "entries"}</p>
        </div>
        {groups.length ? <div className="space-y-7 p-4 sm:p-6">
          {groups.map((group) => <section key={group.label} aria-label={group.label}>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-accent-text">{group.label}</h2>
            <div className="relative space-y-4 border-l border-divider pl-5 sm:pl-6">
              {group.items.map((entry) => {
                const data = ACTION_ICON[entry.type] ?? { icon: RotateCcwClock, tone: "bg-main text-secondary" }; const Icon = data.icon;
                const actorId = typeof entry.actorId === "string" ? entry.actorId : entry.actorId?._id;
                const actorName = typeof entry.actorId === "string" ? "Someone" : entry.actorId?.username || "Someone";
                const time = relativeTime(entry.createdAt);
                return <article key={entry._id} className="relative flex items-start gap-3">
                  <span className={`absolute -left-[31px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-input sm:-left-[35px] ${data.tone}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1"><p className="text-sm leading-5 text-primary">{actorId === user?._id ? `You ${entry.text}` : `${actorName} ${entry.text}`}</p></div>
                  {time.label && <time className="shrink-0 pt-0.5 text-xs tabular-nums text-secondary" dateTime={validDate(entry.createdAt)?.toISOString()} title={time.full}>{time.label}</time>}
                </article>;
              })}
            </div>
          </section>)}
        </div> : <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent-text"><CalendarDays className="h-5 w-5" /></span>
          <h2 className="text-sm font-medium text-primary">{entries.length ? "No activity in this category" : "No activity yet"}</h2>
          <p className="mt-1 max-w-sm text-sm text-secondary">{entries.length ? "Try another category to see more updates." : "Changes across your tasks, boards, and teams will show up here."}</p>
          {entries.length > 0 && category !== "All" && <button type="button" onClick={() => setCategory("All")} className="mt-3 cursor-pointer text-sm font-medium text-accent-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Clear filter</button>}
        </div>}
      </div>
      </section>
      <aside aria-label="Activity summary" className="order-2 min-w-0 rounded-2xl border border-divider bg-input p-4 shadow-sm sm:p-5 lg:order-none lg:sticky lg:top-6">
        <h2 className="text-base font-semibold text-primary">Activity summary</h2>
        <p className="mt-1 text-sm text-secondary">{entries.length} total {entries.length === 1 ? "entry" : "entries"}</p>
        <div className="mt-4 space-y-1 border-y border-divider py-3">
          {([ ["Tasks", CheckSquare, "bg-success/10 text-success"], ["Boards", FolderKanban, "bg-sky-500/10 text-sky-700 dark:text-sky-300"], ["Teams", Users, "bg-accent-soft text-accent-text"] ] as const).map(([item, Icon, tone]) => <button key={item} type="button" aria-label={`Filter by ${item} (${summaryCounts[item]} ${summaryCounts[item] === 1 ? "entry" : "entries"})`} aria-pressed={category === item} onClick={() => setCategory(category === item ? "All" : item)} className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-sm transition-colors hover:bg-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${category === item ? "text-accent-text" : "text-secondary"}`}><span className="flex items-center gap-2"><span className={`grid size-7 place-items-center rounded-lg ${tone}`}><Icon className="size-4" aria-hidden="true" /></span>{item}</span><span className="tabular-nums">{summaryCounts[item]}</span></button>)}
        </div>
        <div className="mt-4 space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wider text-secondary">Recency</h3>{Object.entries(recency).map(([label, count]) => <p key={label} className="flex justify-between text-sm text-secondary"><span>{label}</span><span className="tabular-nums">{count}</span></p>)}</div>
        {latest && <p className="mt-4 border-t border-divider pt-3 text-xs text-secondary">Most recent<br /><time className="mt-1 inline-block text-primary" dateTime={latest.toISOString()} title={latest.toLocaleString()}>{latest.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time></p>}
      </aside>
      </div>
    </main>
  );
}
