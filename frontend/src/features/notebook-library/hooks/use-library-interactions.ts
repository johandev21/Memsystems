import { useState } from "react";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { canMoveFolder, descendantNotebooks } from "../model/folder-hierarchy";
import type { LibraryFolder, LibraryNotebook } from "../model/types";

interface UseLibraryInteractionsParams {
  folders: LibraryFolder[];
  notebooks: LibraryNotebook[];
  onMoveFolder: (folderId: string, parentId: string | null) => void;
  onMoveNotebook: (notebookId: string, folderId: string | null) => void;
}

export function useLibraryInteractions({
  folders,
  notebooks,
  onMoveFolder,
  onMoveNotebook,
}: UseLibraryInteractionsParams) {
  const [draggedItem, setDraggedItem] = useState<{
    kind: "folder" | "notebook";
    id: string;
  } | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );
  const draggedNotebook =
    draggedItem?.kind === "notebook"
      ? notebooks.find((notebook) => notebook.id === draggedItem.id)
      : undefined;
  const draggedFolder =
    draggedItem?.kind === "folder"
      ? folders.find((folder) => folder.id === draggedItem.id)
      : undefined;
  const draggedFolderNotebooks = draggedFolder
    ? descendantNotebooks(folders, notebooks, draggedFolder.id)
    : [];

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current;
    setOverId(null);
    setDraggedItem(
      data?.kind === "folder" || data?.kind === "notebook"
        ? { kind: data.kind, id: String(data.folderId ?? data.notebookId) }
        : null,
    );
  }

  function handleDragOver(event: DragOverEvent) {
    setOverId(event.over ? String(event.over.id) : null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDraggedItem(null);
    setOverId(null);
    if (!over || !("folderId" in (over.data.current ?? {}))) return;
    const folderId = over.data.current?.folderId;
    if (folderId !== null && typeof folderId !== "string") return;
    const data = active.data.current;
    if (data?.kind === "folder") {
      if (!canMoveFolder(folders, String(data.folderId), folderId)) return;
      onMoveFolder(String(data.folderId), folderId);
    } else if (data?.kind === "notebook") {
      const notebook = notebooks.find((item) => item.id === data.notebookId);
      if (!notebook || notebook.folderId === folderId) return;
      onMoveNotebook(String(data.notebookId), folderId);
    }
  }

  const overFolderId = overId?.startsWith("folder:") ? overId.slice("folder:".length) : null;
  const isOverFolder =
    overFolderId !== null &&
    draggedItem !== null &&
    (draggedItem.kind === "notebook" ||
      (draggedItem.kind === "folder" && canMoveFolder(folders, draggedItem.id, overFolderId)));

  const overBreadcrumbRaw = overId?.startsWith("breadcrumb:")
    ? overId.slice("breadcrumb:".length)
    : null;
  const overBreadcrumbFolderId =
    overBreadcrumbRaw === null ? undefined : overBreadcrumbRaw === "root" ? null : overBreadcrumbRaw;
  const isOverBreadcrumb =
    overBreadcrumbFolderId !== undefined &&
    draggedItem !== null &&
    (draggedItem.kind === "notebook"
      ? draggedNotebook !== undefined && draggedNotebook.folderId !== overBreadcrumbFolderId
      : draggedFolder !== undefined &&
        draggedFolder.parentId !== overBreadcrumbFolderId &&
        canMoveFolder(folders, draggedItem.id, overBreadcrumbFolderId));

  return {
    sensors,
    draggedNotebook,
    draggedFolder,
    draggedFolderNotebooks,
    overId,
    isOverFolder,
    isOverBreadcrumb,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    cancelDrag: () => {
      setDraggedItem(null);
      setOverId(null);
    },
  };
}
