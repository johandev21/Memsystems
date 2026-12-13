import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sourceSummaryQueryOptions } from "@/features/sources";
import type { ActiveGeneration } from "@/features/study-material-generation/hooks/use-generation-store";
import { ActiveGenerationList, StudioResources } from "./studio-resources";

function generation(id: string, status: ActiveGeneration["status"]): ActiveGeneration {
  return { id, status, notebookId: "notebook", kind: "quiz", brief: "", startedAt: 0, lastChunkAt: 0 };
}

function renderStudioResources(sourceCount: number, onGenerate = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });
  queryClient.setQueryData(sourceSummaryQueryOptions("nb-1").queryKey, {
    count: sourceCount,
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <StudioResources notebookId="nb-1" collapsed={false} onGenerate={onGenerate} />
    </QueryClientProvider>,
  );
}

describe("ActiveGenerationList", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows counts and dismisses only failures in a large batch", () => {
    const onCancel = vi.fn();
    const generations = [...Array.from({ length: 98 }, (_, i) => generation(String(i), "streaming")), generation("failed-1", "error"), generation("failed-2", "error")];
    render(<ActiveGenerationList generations={generations} totalSourceCount={1} onCancel={onCancel} />);
    expect(screen.getByText("98 in progress")).toBeTruthy();
    expect(screen.getByText("2 failed")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Generation activity" })).getAllByRole("button")).toHaveLength(100);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss errors" }));
    expect(onCancel.mock.calls).toEqual([["failed-1"], ["failed-2"]]);
  });
});

describe("StudioResources", () => {
  afterEach(() => {
    cleanup();
  });

  it("disables generation buttons and explains why on focus/hover when there are no sources", async () => {
    const onGenerate = vi.fn();
    renderStudioResources(0, onGenerate);

    const quizButton = screen.getByRole("button", { name: "Quiz" }) as HTMLButtonElement;
    expect(quizButton.disabled).toBe(true);
    fireEvent.click(quizButton);
    expect(onGenerate).not.toHaveBeenCalled();

    const trigger = quizButton.closest("[data-slot='tooltip-trigger']") as HTMLElement;
    expect(trigger).toBeTruthy();
    fireEvent.focus(trigger);

    expect(
      await screen.findByText("Add at least one source to generate study materials."),
    ).toBeTruthy();
  });

  it("enables generation buttons and invokes onGenerate when sources exist", () => {
    const onGenerate = vi.fn();
    renderStudioResources(2, onGenerate);

    const quizButton = screen.getByRole("button", { name: "Quiz" }) as HTMLButtonElement;
    expect(quizButton.disabled).toBe(false);
    expect(quizButton.closest("[data-slot='tooltip-trigger']")).toBeNull();

    fireEvent.click(quizButton);
    expect(onGenerate).toHaveBeenCalledWith("quiz");
  });
});
