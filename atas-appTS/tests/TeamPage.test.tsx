import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TeamPage from "@/features/teams/pages/TeamPage";
import { teamApi } from "@/features/teams/api/teamApi";
import { apiRequest } from "@/lib/apiClient";
import { useAuth } from "@/features/auth/context/AuthContext";

vi.mock("@/features/teams/api/teamApi", () => ({
  teamApi: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    searchMembers: vi.fn(),
  },
}));
vi.mock("@/lib/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("@/features/auth/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const owner = { _id: "me", username: "Morgan", email: "m@example.test" };
const teammate = { _id: "u2", username: "Sam", email: "s@example.test" };
const team = {
  _id: "t1",
  name: "Studio",
  owner,
  members: [{ user: teammate, role: "Viewer" as const }],
};

describe("TeamPage", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
    };
  });
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({ user: owner } as never);
    vi.mocked(apiRequest)
      .mockReset()
      .mockResolvedValue({ teams: [team] } as never);
    vi.mocked(teamApi.create)
      .mockReset()
      .mockResolvedValue({
        message: "ok",
        team: { ...team, _id: "t2", name: "New team", members: [] },
      });
    vi.mocked(teamApi.update)
      .mockReset()
      .mockResolvedValue({ message: "ok", team });
    vi.mocked(teamApi.remove).mockReset().mockResolvedValue({ message: "ok" });
    vi.mocked(teamApi.searchMembers)
      .mockReset()
      .mockResolvedValue({
        users: [{ _id: "u3", username: "Taylor", email: "t@example.test" }],
      });
  });

  it("creates a team", async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockResolvedValue({ teams: [] } as never);
    render(<TeamPage />);
    await user.type(
      await screen.findByPlaceholderText("Team name"),
      "New team",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(teamApi.create).toHaveBeenCalledWith({ name: "New team" }),
    );
    expect(
      await screen.findByRole("heading", { name: "New team" }),
    ).toBeInTheDocument();
  });

  it("debounces member search, stages an invite, and saves it", async () => {
    const user = userEvent.setup();
    render(<TeamPage />);
    const search = await screen.findByPlaceholderText(
      "Search by username or email",
    );
    await user.type(search, "tay");
    expect(teamApi.searchMembers).not.toHaveBeenCalled();
    expect(
      await screen.findByText("Taylor", {}, { timeout: 1500 }),
    ).toBeInTheDocument();
    expect(teamApi.searchMembers).toHaveBeenCalledWith(
      "tay",
      expect.any(AbortSignal),
    );
    await user.click(screen.getByRole("button", { name: /Taylor/ }));
    await user.click(
      screen.getByRole("button", { name: "Save 1 new members" }),
    );
    await waitFor(() =>
      expect(teamApi.update).toHaveBeenCalledWith("t1", {
        members: [
          { user: "u2", role: "Viewer" },
          { user: "u3", role: "Editor" },
        ],
      }),
    );
  });

  it("shows an inline search error without toasting the raw failure", async () => {
    const user = userEvent.setup();
    const { toast } = await import("react-toastify");
    vi.mocked(teamApi.searchMembers).mockRejectedValueOnce(new Error("404 Cannot find /api/account/search?q=secret@example.test"));
    render(<TeamPage />);
    await user.type(await screen.findByPlaceholderText("Search by username or email"), "secret@example.test");
    expect(await screen.findByText("Unable to search users right now.", {}, { timeout: 1500 })).toBeInTheDocument();
    expect(screen.queryByText("No matching users.")).not.toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("updates a member role and confirms team deletion", async () => {
    const user = userEvent.setup();
    render(<TeamPage />);
    await screen.findByRole("heading", { name: "Studio" });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Role for Sam" }),
      "Editor",
    );
    await waitFor(() =>
      expect(teamApi.update).toHaveBeenCalledWith("t1", {
        members: [{ user: "u2", role: "Editor" }],
      }),
    );
    await user.click(screen.getByRole("button", { name: "Delete team" }));
    expect(screen.getByText("Delete team?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(teamApi.remove).toHaveBeenCalledWith("t1"));
    expect(await screen.findByText("No teams yet")).toBeInTheDocument();
  });

  it("shows the read-only permissions note to non-owners", async () => {
    vi.mocked(useAuth).mockReturnValue({ user: teammate } as never);
    render(<TeamPage />);
    expect(await screen.findByText("Only team owners can invite members, change roles, or delete the team.")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search by username or email")).not.toBeInTheDocument();
  });
});
