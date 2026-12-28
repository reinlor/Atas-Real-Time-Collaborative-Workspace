import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

function Probe({ value, delay }: { value: string; delay: number }) {
  const debounced = useDebouncedValue(value, delay);
  return <output>{debounced}</output>;
}

describe("useDebouncedValue", () => {
  afterEach(() => vi.useRealTimers());

  it("coalesces rapid changes into the latest value", () => {
    vi.useFakeTimers();
    const view = render(<Probe value="a" delay={300} />);
    view.rerender(<Probe value="ab" delay={300} />);
    act(() => vi.advanceTimersByTime(150));
    view.rerender(<Probe value="abc" delay={300} />);
    act(() => vi.advanceTimersByTime(299));
    expect(screen.getByText("a")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("abc")).toBeInTheDocument();
  });

  it("restarts the timer when the delay changes", () => {
    vi.useFakeTimers();
    const view = render(<Probe value="old" delay={500} />);
    view.rerender(<Probe value="new" delay={500} />);
    act(() => vi.advanceTimersByTime(300));
    view.rerender(<Probe value="new" delay={100} />);
    act(() => vi.advanceTimersByTime(99));
    expect(screen.getByText("old")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("new")).toBeInTheDocument();
  });

  it("clears the pending timer on unmount", () => {
    vi.useFakeTimers();
    const clear = vi.spyOn(globalThis, "clearTimeout");
    const view = render(<Probe value="first" delay={250} />);
    view.rerender(<Probe value="second" delay={250} />);
    view.unmount();
    expect(clear).toHaveBeenCalled();
    act(() => vi.runOnlyPendingTimers());
    clear.mockRestore();
  });
});
