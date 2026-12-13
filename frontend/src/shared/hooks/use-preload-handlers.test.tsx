import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDelayedBusy, usePreloadHandlers } from "./use-preload-handlers";

function TriggerButton({
  preload,
  hoverDelayMs = 60,
  onPreload,
}: {
  preload: (intent?: string) => void;
  hoverDelayMs?: number;
  onPreload?: (intent: string) => void;
}) {
  const handlers = usePreloadHandlers(
    {
      preload: (intent) => {
        preload(intent);
        return Promise.resolve();
      },
    },
    { hoverDelayMs, onPreload },
  );

  return (
    <button type="button" {...handlers}>
      Open
    </button>
  );
}

function BusyProbe({ active, delayMs = 120 }: { active: boolean; delayMs?: number }) {
  const busy = useDelayedBusy(active, delayMs);
  return <div data-testid="busy">{busy ? "busy" : "idle"}</div>;
}

describe("usePreloadHandlers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("delays mouse hover preload and cancels if pointer leaves before delay", () => {
    const preload = vi.fn();
    render(<TriggerButton preload={preload} hoverDelayMs={60} />);
    const button = screen.getByRole("button", { name: "Open" });

    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    vi.advanceTimersByTime(30);
    fireEvent.pointerLeave(button);
    vi.advanceTimersByTime(100);
    expect(preload).not.toHaveBeenCalled();

    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    vi.advanceTimersByTime(60);
    expect(preload).toHaveBeenCalledTimes(1);
    expect(preload).toHaveBeenCalledWith("hover");
  });

  it("preloads immediately on focus, pointerdown, and touchstart", () => {
    const preload = vi.fn();
    render(<TriggerButton preload={preload} />);
    const button = screen.getByRole("button", { name: "Open" });

    fireEvent.focus(button);
    expect(preload).toHaveBeenLastCalledWith("focus");

    fireEvent.pointerDown(button);
    expect(preload).toHaveBeenLastCalledWith("press");

    fireEvent.touchStart(button);
    expect(preload).toHaveBeenLastCalledWith("press");
  });

  it("ignores touch pointerEnter so touch relies on touchstart/pointerdown", () => {
    const preload = vi.fn();
    render(<TriggerButton preload={preload} hoverDelayMs={0} />);
    const button = screen.getByRole("button", { name: "Open" });

    const touchEnter = new MouseEvent("pointerover", { bubbles: true });
    Object.defineProperty(touchEnter, "pointerType", { value: "touch" });
    fireEvent(button, touchEnter);
    vi.advanceTimersByTime(100);
    expect(preload).not.toHaveBeenCalled();
  });
});

describe("useDelayedBusy", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stays false if loading finishes before delay, and flips true after delay", () => {
    const { rerender } = render(<BusyProbe active={true} delayMs={120} />);
    expect(screen.getByTestId("busy").textContent).toBe("idle");

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId("busy").textContent).toBe("idle");

    act(() => {
      vi.advanceTimersByTime(25);
    });
    expect(screen.getByTestId("busy").textContent).toBe("busy");

    rerender(<BusyProbe active={false} delayMs={120} />);
    expect(screen.getByTestId("busy").textContent).toBe("idle");
  });
});
