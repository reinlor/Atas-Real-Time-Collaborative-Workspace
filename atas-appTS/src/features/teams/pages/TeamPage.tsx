import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Trash, Users, X, Plus, Crown, Pencil, Eye } from "lucide-react";
import { toast } from "react-toastify";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { teamApi } from "@/features/teams/api/teamApi";
import type {
  Team,
  TeamRole,
  TeamUser,
} from "@/features/teams/types/team.types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { apiRequest, getApiErrorMessage } from "@/lib/apiClient";

const field =
  "bg-input border border-divider rounded-lg px-3 py-2 text-sm text-primary placeholder-accent-color/70 outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

function MemberSearch({
  excludeIds,
  onPick,
}: {
  excludeIds: string[];
  onPick: (user: TeamUser) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TeamUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const debounced = useDebouncedValue(query, 350);
  useEffect(() => {
    const trimmed = debounced.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      setSearchError(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    setSearchError(false);
    void teamApi
      .searchMembers(trimmed, controller.signal)
      .then((result) => setResults(result.users ?? []))
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) return;
        setResults([]);
        setSearchError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });
    return () => controller.abort();
  }, [debounced]);
  const visible = useMemo(
    () => results.filter((user) => !excludeIds.includes(user._id)),
    [results, excludeIds],
  );
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-accent-color" />
      <input
        className={`${field} w-full pl-9`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by username or email"
      />
      {!!query.trim() && (
        <div className="absolute z-20 mt-1.5 w-full bg-input border border-divider rounded-xl shadow-xl shadow-black/10 dark:shadow-black/30 max-h-60 overflow-y-auto">
          {searching ? (
            <p className="p-3 text-secondary text-sm">Searching…</p>
          ) : searchError ? (
            <p role="alert" className="p-3 text-danger text-sm">Unable to search users right now.</p>
          ) : visible.length ? (
            visible.map((person) => (
              <button
                key={person._id}
                type="button"
                onClick={() => onPick(person)}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand cursor-pointer"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-text">{initials(person.username)}</span>
                <span className="text-primary text-sm">
                  {person.username}
                  <small className="block text-secondary">{person.email}</small>
                </span>
              </button>
            ))
          ) : (
            <p className="p-3 text-secondary text-sm">No matching users.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function TeamPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [staged, setStaged] = useState<Array<TeamUser & { role: TeamRole }>>(
    [],
  );
  const [pendingDelete, setPendingDelete] = useState<Team | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<{ teams: Team[] }>("/api/team/get", {
      signal: controller.signal,
    })
      .then((data) => {
        setTeams(data.teams ?? []);
        setActiveId(data.teams?.[0]?._id ?? null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          toast.error(getApiErrorMessage(error, "Failed to load your teams."));
          setTeams([]);
        }
      });
    return () => controller.abort();
  }, []);
  const active = useMemo(
    () => teams?.find((team) => team._id === activeId) ?? null,
    [teams, activeId],
  );
  const isOwner = useMemo(
    () => Boolean(user && active && active.owner._id === user._id),
    [user, active],
  );
  const update = useCallback(
    (team: Team) =>
      setTeams(
        (previous) =>
          previous?.map((item) => (item._id === team._id ? team : item)) ?? [],
      ),
    [],
  );
  const create = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!name.trim()) return;
      setBusy(true);
      try {
        const result = await teamApi.create({ name: name.trim() });
        setTeams((prev) => [...(prev ?? []), result.team]);
        setActiveId(result.team._id);
        setName("");
        toast.success("Team created");
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Could not create team."));
      } finally {
        setBusy(false);
      }
    },
    [name],
  );
  const saveMembers = useCallback(
    async (
      members: Array<{ user: string; role: TeamRole }>,
      success: string,
    ) => {
      if (!active) return;
      try {
        const result = await teamApi.update(active._id, { members });
        update(result.team);
        toast.success(success);
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Could not update team."));
      }
    },
    [active, update],
  );
  const changeRole = useCallback(
    (id: string, role: TeamRole) => {
      if (active)
        void saveMembers(
          active.members.map((member) => ({
            user: member.user._id,
            role: member.user._id === id ? role : member.role,
          })),
          "Role updated",
        );
    },
    [active, saveMembers],
  );
  const removeMember = useCallback(
    (id: string) => {
      if (active)
        void saveMembers(
          active.members
            .filter((member) => member.user._id !== id)
            .map((member) => ({ user: member.user._id, role: member.role })),
          "Member removed",
        );
    },
    [active, saveMembers],
  );
  const deleteTeam = useCallback(async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await teamApi.remove(pendingDelete._id);
      const rest = (teams ?? []).filter(
        (team) => team._id !== pendingDelete._id,
      );
      setTeams(rest);
      setActiveId(rest[0]?._id ?? null);
      setPendingDelete(null);
      toast.success("Team deleted");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not delete team."));
    } finally {
      setBusy(false);
    }
  }, [pendingDelete, teams]);
  if (teams === null)
    return (
      <div className="h-14 max-w-md rounded-lg border border-divider bg-input animate-pulse" />
    );
  const form = (
    <form onSubmit={create} className="flex gap-2">
      <input
        className={`${field} flex-1`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={80}
        placeholder="Team name"
      />
      <Button type="submit" disabled={!name.trim() || busy}>
        Create
      </Button>
    </form>
  );
  if (!teams.length)
    return (
      <section className="max-w-sm mx-auto py-24 text-center">
        <Users className="mx-auto mb-4 text-accent-color" />
        <h2 className="text-primary">No teams yet</h2>
        <p className="text-secondary text-sm my-3">
          Create a team to invite people.
        </p>
        {form}
      </section>
    );
  const existing = active?.members.map((member) => member.user._id) ?? [];
  return (
    <main className="mx-auto w-full max-w-7xl min-w-0 text-primary">
      <div className="mb-5 flex justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {teams.map((team) => (
            <button
              key={team._id}
              onClick={() => {
                setActiveId(team._id);
                setStaged([]);
              }}
              className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-main ${team._id === activeId ? "bg-brand text-main" : "bg-input text-secondary hover:text-primary"}`}
            >
              {team.name}
            </button>
          ))}
        </div>
        <Button type="button" size="sm" onClick={() => setName(name ? "" : " ")} aria-label="New team"><Plus className="h-4 w-4" /> New team</Button>
      </div>
      {name !== "" && <div className="mb-4">{form}</div>}
      {active && (
        <>
          <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0 rounded-2xl border border-divider bg-input p-4 shadow-sm sm:p-5">
          <header className="flex justify-between">
            <h1 className="text-xl font-semibold">{active.name}</h1>
            {isOwner && (
              <button
                aria-label="Delete team"
                onClick={() => setPendingDelete(active)}
              >
                <Trash className="w-4 h-4 text-accent-color hover:text-danger" />
              </button>
            )}
          </header>
          {isOwner && (
            <div className="mt-4">
              <MemberSearch
                excludeIds={[
                  ...existing,
                  ...staged.map((member) => member._id),
                ]}
                onPick={(person) =>
                  setStaged((prev) => [...prev, { ...person, role: "Editor" }])
                }
              />
            </div>
          )}
          <div className="mt-5 space-y-2">
            {[
              { user: active.owner, role: "Owner" as const },
              ...active.members,
            ].map((member) => (
              <div
                key={member.user._id}
                className="flex min-w-0 items-center gap-3 rounded-xl bg-input border border-divider p-3"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-text">
                  {initials(member.user.username)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {member.user.username}
                    <small title={member.user.email} className="block truncate text-xs text-secondary">
                    {member.user.email}
                  </small>
                </span>
                {member.role === "Owner" ? (
                  <span>Owner</span>
                ) : isOwner ? (
                  <>
                    <select
                      aria-label={`Role for ${member.user.username}`}
                      value={member.role}
                      onChange={(event) =>
                        changeRole(
                          member.user._id,
                          event.target.value as TeamRole,
                        )
                      }
                      className="bg-main rounded p-1 text-xs"
                    >
                      <option>Editor</option>
                      <option>Viewer</option>
                    </select>
                    <button type="button"
                      aria-label={`Remove ${member.user.username}`}
                      onClick={() => removeMember(member.user._id)}
                      className="grid size-8 cursor-pointer place-items-center rounded-lg text-secondary hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <X className="w-4 h-4 text-accent-color" />
                    </button>
                  </>
                ) : (
                  <span>{member.role}</span>
                )}
              </div>
            ))}
            {staged.map((person) => (
              <div
                key={person._id}
                className="flex gap-2 items-center bg-input p-2"
              >
                {person.username}
                <select
                  value={person.role}
                  onChange={(event) =>
                    setStaged((prev) =>
                      prev.map((item) =>
                        item._id === person._id
                          ? { ...item, role: event.target.value as TeamRole }
                          : item,
                      ),
                    )
                  }
                >
                  <option>Editor</option>
                  <option>Viewer</option>
                </select>
                <button
                  onClick={() =>
                    setStaged((prev) =>
                      prev.filter((item) => item._id !== person._id),
                    )
                  }
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
          {staged.length > 0 && (
            <Button
              className="mt-4"
              onClick={() =>
                void saveMembers(
                  [
                    ...active.members.map((member) => ({
                      user: member.user._id,
                      role: member.role,
                    })),
                    ...staged.map((member) => ({
                      user: member._id,
                      role: member.role,
                    })),
                  ],
                  "Team updated",
                ).then(() => setStaged([]))
              }
            >
              Save {staged.length} new members
            </Button>
          )}
          </section>
          <aside className="min-w-0 rounded-2xl border border-divider bg-input p-4 shadow-sm sm:p-5 lg:sticky lg:top-6">
            <h2 className="text-base font-semibold">Team overview</h2>
            <p className="mt-1 text-sm text-secondary">{active.members.length + 1} total {active.members.length + 1 === 1 ? "member" : "members"}</p>
            <div className="mt-4 space-y-2 border-y border-divider py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary">Roles</p>
              <p className="flex justify-between text-sm text-secondary"><span className="flex items-center gap-2"><Crown className="size-4 text-accent-text" />Owners</span><span className="tabular-nums">1</span></p>
              <p className="flex justify-between text-sm text-secondary"><span className="flex items-center gap-2"><Pencil className="size-4 text-accent-text" />Editors</span><span className="tabular-nums">{active.members.filter((m) => m.role === "Editor").length}</span></p>
              <p className="flex justify-between text-sm text-secondary"><span className="flex items-center gap-2"><Eye className="size-4 text-accent-text" />Viewers</span><span className="tabular-nums">{active.members.filter((m) => m.role === "Viewer").length}</span></p>
            </div>
            <div className="mt-4 space-y-2 text-xs leading-relaxed text-secondary"><p><strong className="text-primary">Owner</strong> manages the team and its members.</p><p><strong className="text-primary">Editor</strong> collaborates on shared work.</p><p><strong className="text-primary">Viewer</strong> views shared work.</p></div>
            {!isOwner && <p className="mt-4 rounded-lg border border-divider bg-main p-3 text-xs leading-relaxed text-secondary">Only team owners can invite members, change roles, or delete the team.</p>}
          </aside>
          </div>
        </>
      )}
      <Modal
        title="Delete team?"
        content={
          pendingDelete
            ? `This will permanently delete ${pendingDelete.name}. This can't be undone.`
            : ""
        }
        display={Boolean(pendingDelete)}
        onConfirm={() => void deleteTeam()}
        onCancel={() => !busy && setPendingDelete(null)}
        confirmIsLoading={busy}
        confirmLabel="Delete"
      />
    </main>
  );
}
