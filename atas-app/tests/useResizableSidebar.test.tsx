import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useResizableSidebar } from "@/hooks/useResizableSidebar";

function Probe() {
  const sidebar = useResizableSidebar();
  return (
    <>
      <output>{sidebar.width}</output>
      <output>{String(sidebar.isCollapsed)}</output>
      <div data-testid="handle" {...sidebar.handleProps} />
      <button onClick={sidebar.toggleCollapsed}>toggle</button>
    </>
  );
}

describe("useResizableSidebar", () => {
  beforeEach(() => window.localStorage.clear());

  it("clamps pointer resizing to the supported width range", () => {
    render(<Probe />);
    const handle = screen.getByTestId("handle");
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 500 });
    expect(screen.getByText("360")).toBeInTheDocument();
    fireEvent.pointerUp(window, { pointerId: 1 });
  });

  it("resets width on double click", () => {
    window.localStorage.setItem("atas-sidebar-width", "320");
    render(<Probe />);
    fireEvent.doubleClick(screen.getByTestId("handle"));
    expect(screen.getByText("240")).toBeInTheDocument();
  });

  it("toggles collapse and supports keyboard resizing", () => {
    render(<Probe />);
    const handle = screen.getByTestId("handle");
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(screen.getByText("256")).toBeInTheDocument();
    fireEvent.click(screen.getByText("toggle"));
    expect(screen.getByText("true")).toBeInTheDocument();
  });
});
