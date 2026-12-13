import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LibraryFolder, LibraryNotebook } from "../model/types";
import { useLibraryInteractions } from "./use-library-interactions";

const folders: LibraryFolder[] = [
  { id: "f1", name: "One", parentId: null, createdAt: "", updatedAt: "" },
  { id: "f2", name: "Two", parentId: "f1", createdAt: "", updatedAt: "" },
];

const notebooks: LibraryNotebook[] = [
  {
    id: "n1",
    title: "Filed notebook",
    description: "",
    icon: "notebook",
    coverUrl: null,
    coverVariants: null,
    folderId: "f1",
    createdAt: "",
    updatedAt: "",
  },
  {
    id: "n2",
    title: "Root notebook",
    description: "",
    icon: "notebook",
    coverUrl: null,
    coverVariants: null,
    folderId: null,
    createdAt: "",
    updatedAt: "",
  },
];

function dragEnd(active: Record<string, unknown>, over: Record<string, unknown> | null) {
  return {
    active: { data: { current: active } },
    over: over ? { data: { current: over } } : null,
  } as unknown as DragEndEvent;
}

function renderInteractions() {
  const onMoveFolder = vi.fn();
  const onMoveNotebook = vi.fn();
  const { result } = renderHook(() =>
    useLibraryInteractions({ folders, notebooks, onMoveFolder, onMoveNotebook }),
  );
  return { result, onMoveFolder, onMoveNotebook };
}

describe("useLibraryInteractions", () => {
  it("moves a notebook into a folder", () => {
    const { result, onMoveNotebook } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(
        dragEnd({ kind: "notebook", notebookId: "n2" }, { folderId: "f1" }),
      ),
    );
    expect(onMoveNotebook).toHaveBeenCalledWith("n2", "f1");
  });

  it("moves a notebook back to the library root", () => {
    const { result, onMoveNotebook } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(
        dragEnd({ kind: "notebook", notebookId: "n1" }, { folderId: null }),
      ),
    );
    expect(onMoveNotebook).toHaveBeenCalledWith("n1", null);
  });

  it("ignores dropping a notebook onto its current folder", () => {
    const { result, onMoveNotebook } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(
        dragEnd({ kind: "notebook", notebookId: "n1" }, { folderId: "f1" }),
      ),
    );
    expect(onMoveNotebook).not.toHaveBeenCalled();
  });

  it("moves a folder into another folder", () => {
    const { result, onMoveFolder } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(dragEnd({ kind: "folder", folderId: "f2" }, { folderId: null })),
    );
    expect(onMoveFolder).toHaveBeenCalledWith("f2", null);
  });

  it("ignores dropping a folder onto itself or one of its descendants", () => {
    const { result, onMoveFolder } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(dragEnd({ kind: "folder", folderId: "f1" }, { folderId: "f1" })),
    );
    act(() =>
      result.current.handleDragEnd(dragEnd({ kind: "folder", folderId: "f1" }, { folderId: "f2" })),
    );
    expect(onMoveFolder).not.toHaveBeenCalled();
  });

  it("ignores drops without a folder target", () => {
    const { result, onMoveFolder, onMoveNotebook } = renderInteractions();
    act(() =>
      result.current.handleDragEnd(
        dragEnd({ kind: "notebook", notebookId: "n1" }, { somethingElse: true }),
      ),
    );
    act(() => result.current.handleDragEnd(dragEnd({ kind: "folder", folderId: "f1" }, null)));
    expect(onMoveNotebook).not.toHaveBeenCalled();
    expect(onMoveFolder).not.toHaveBeenCalled();
  });

  it("sets isOverFolder only when hovering a valid folder target", () => {
    const { result } = renderInteractions();
    expect(result.current.isOverFolder).toBe(false);

    act(() =>
      result.current.handleDragStart({
        active: { data: { current: { kind: "notebook", notebookId: "n1" } } },
      } as unknown as DragStartEvent),
    );
    expect(result.current.isOverFolder).toBe(false);

    // Dragging outside the grid or over the current folder grid does not flag either
    act(() => result.current.handleDragOver({ over: null } as unknown as DragOverEvent));
    expect(result.current.isOverFolder).toBe(false);
    expect(result.current.isOverBreadcrumb).toBe(false);
    act(() =>
      result.current.handleDragOver({ over: { id: "library:root" } } as unknown as DragOverEvent),
    );
    expect(result.current.isOverFolder).toBe(false);
    expect(result.current.isOverBreadcrumb).toBe(false);

    // Hovering a parent/root breadcrumb that changes the notebook's folder flags isOverBreadcrumb
    act(() =>
      result.current.handleDragOver({ over: { id: "breadcrumb:root" } } as unknown as DragOverEvent),
    );
    expect(result.current.isOverFolder).toBe(false);
    expect(result.current.isOverBreadcrumb).toBe(true);

    // Hovering the notebook's own current folder breadcrumb is a no-op and does not scale down
    act(() =>
      result.current.handleDragOver({ over: { id: "breadcrumb:f1" } } as unknown as DragOverEvent),
    );
    expect(result.current.isOverBreadcrumb).toBe(false);

    // Hovering a folder flags isOverFolder
    act(() =>
      result.current.handleDragOver({ over: { id: "folder:f2" } } as unknown as DragOverEvent),
    );
    expect(result.current.isOverFolder).toBe(true);
    expect(result.current.isOverBreadcrumb).toBe(false);

    // Ending or cancelling the drag resets isOverFolder
    act(() =>
      result.current.handleDragEnd(
        dragEnd({ kind: "notebook", notebookId: "n2" }, { folderId: "f2" }),
      ),
    );
    expect(result.current.isOverFolder).toBe(false);

    act(() =>
      result.current.handleDragStart({
        active: { data: { current: { kind: "notebook", notebookId: "n1" } } },
      } as unknown as DragStartEvent),
    );
    act(() =>
      result.current.handleDragOver({ over: { id: "folder:f2" } } as unknown as DragOverEvent),
    );
    expect(result.current.isOverFolder).toBe(true);
    act(() => result.current.cancelDrag());
    expect(result.current.isOverFolder).toBe(false);
  });
});
