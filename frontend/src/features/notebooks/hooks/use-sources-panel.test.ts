import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useSourcesPanel } from "./use-sources-panel";

describe("useSourcesPanel", () => {
  it("captures full citation target payload and increments requestId on repeated clicks", () => {
    const { result } = renderHook(() => useSourcesPanel());

    act(() => {
      window.dispatchEvent(
        new CustomEvent("open-source-viewer", {
          detail: {
            sourceId: "source-1",
            locator: null,
            quote: "Demonstrations depend on necessary premises.",
            context: "Logic begins with primary principles.",
            sectionPath: ["Aristotle", "Logic"],
          },
        }),
      );
    });

    expect(result.current.selectedSourceId).toBe("source-1");
    expect(result.current.citationTarget).toEqual({
      locator: null,
      quote: "Demonstrations depend on necessary premises.",
      context: "Logic begins with primary principles.",
      sectionPath: ["Aristotle", "Logic"],
      requestId: 1,
    });

    // Clicking the same citation again increments requestId so the viewer re-scrolls
    act(() => {
      window.dispatchEvent(
        new CustomEvent("open-source-viewer", {
          detail: {
            sourceId: "source-1",
            locator: null,
            quote: "Demonstrations depend on necessary premises.",
            context: "Logic begins with primary principles.",
            sectionPath: ["Aristotle", "Logic"],
          },
        }),
      );
    });

    expect(result.current.citationTarget?.requestId).toBe(2);
  });

  it("clears citationTarget when selecting a source manually", () => {
    const { result } = renderHook(() => useSourcesPanel());

    act(() => {
      window.dispatchEvent(
        new CustomEvent("open-source-viewer", {
          detail: {
            sourceId: "source-1",
            quote: "Some quote",
          },
        }),
      );
    });
    expect(result.current.citationTarget).not.toBeNull();

    act(() => {
      result.current.setSelectedSourceId("source-2");
    });

    expect(result.current.selectedSourceId).toBe("source-2");
    expect(result.current.citationTarget).toBeNull();
  });
});
