import { QueryClientContext } from "@tanstack/react-query";
import { studyMaterialQueryOptions } from "@/features/study-material-viewer/api/study-materials";
import { ContextMenu, ContextMenuTrigger } from "@/shared/components/ui/context-menu";
import { usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { cn } from "@/shared/utils/cn";
import {
  HighlightMatch,
  getTreeRowClassName,
  useIsCoarsePointer,
  useTreeRowDragDrop,
} from "@/shared/components/ui/tree";
import { GripVertical } from "lucide-react";
import { createElement, useContext } from "react";
import { useTranslation } from "react-i18next";
import { getCommandPendingKey } from "../../model/commands";
import type { TreeNode } from "../../model/tree";
import {
  DRAG_ID_PREFIX,
  FOLDER_DROP_ID_PREFIX,
  useTreeControllerContext,
} from "../controller-state";
import { InlineRename } from "./inline-rename";
import { MobileTreeRowActions } from "./mobile-tree-row-actions";
import { RowMenu } from "./row-menu";
import { getTreeIcon } from "./row-icon";
import { studyMaterialsTreeRowVariants } from "./variants";

type RowProps = {
  node: TreeNode;
  depth: number;
};

export function Row({ node, depth }: RowProps) {
  const controller = useTreeControllerContext();
  const isFolder = node.type === "folder";
  const isActiveItem = controller.activeDragItemId === node.id;
  const isSelected = controller.isSelected(node.id);
  const isRenaming = controller.isRenaming(node.id);
  const isOpen = isFolder ? controller.isFolderOpen(node.id) : false;
  const isFocused = controller.isFocused(node.id);
  const isTabbable = controller.tabbableItemId === node.id;
  const isDragDisabled = Boolean(controller.isSearching);
  const isAncestorOnlyFolder =
    isFolder && Boolean(controller.isSearching && controller.ancestorOnlyFolderIds?.has(node.id));
  const isCoarse = useIsCoarsePointer();
  const pendingMoveForDrag = controller.pendingKeys.has(
    getCommandPendingKey({ type: "moveItem", id: node.id, targetFolderId: null }),
  );

  const {
    isDragging,
    isOver,
    canAcceptDrop,
    setNodeRefs,
    rowDragProps,
    handleDragProps,
    listeners,
  } = useTreeRowDragDrop({
    nodeId: node.id,
    isFolder,
    isRenaming,
    isOpen,
    isCoarse,
    isPendingMove: pendingMoveForDrag || isDragDisabled,
    canMove: controller.canMove,
    setFolderOpen: controller.setFolderOpen,
    registerNode: controller.registerNode,
    dragIdPrefix: DRAG_ID_PREFIX,
    folderDropIdPrefix: FOLDER_DROP_ID_PREFIX,
    dragType: "study-material-tree-item",
    folderDropType: "study-materials-folder",
  });

  const pending = useTreeRowPendingCommands(node.id, controller.pendingKeys);
  const queryClient = useContext(QueryClientContext);
  const materialPreloadHandlers = usePreloadHandlers(
    () => {
      if (!queryClient) return;
      void queryClient.prefetchQuery(studyMaterialQueryOptions(node.id)).catch(() => {});
    },
    { disabled: isFolder || isRenaming || !queryClient },
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    materialPreloadHandlers.onPointerDown(event);
    if (!isCoarse && !isDragDisabled) {
      (
        listeners as unknown as { onPointerDown?: (e: React.PointerEvent) => void }
      )?.onPointerDown?.(event as unknown as React.PointerEvent);
    }
    if (event.button !== 0 || isRenaming) return;
    (event.currentTarget as HTMLElement).focus();
    controller.select(node);
  };

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isRenaming) return;
    const target = event.target as HTMLElement;
    if (
      target.closest('[data-slot="study-materials-tree-drag-handle"]') ||
      target.closest('[data-slot="study-materials-tree-row-actions"]')
    ) {
      return;
    }
    event.currentTarget.focus();
    controller.activate(node);
  };

  const row = (
    <div
      ref={setNodeRefs}
      {...rowDragProps}
      data-slot="study-materials-tree-row"
      data-size={controller.size}
      data-selected={isSelected ? "true" : undefined}
      data-focused={isFocused ? "true" : undefined}
      data-renaming={isRenaming ? "true" : undefined}
      data-dragging={isDragging || isActiveItem ? "true" : undefined}
      data-drop-target={isOver && canAcceptDrop ? "valid" : undefined}
      data-pending={pending.isPending ? "true" : undefined}
      data-ancestor-only={isAncestorOnlyFolder ? "true" : undefined}
      aria-expanded={isFolder ? isOpen : undefined}
      aria-level={depth + 1}
      aria-selected={isSelected}
      aria-busy={pending.isPending ? true : undefined}
      role="treeitem"
      tabIndex={isTabbable ? 0 : -1}
      style={{ "--tree-row-pad": `calc(var(--tree-root-inset) + ${depth} * var(--tree-indent-step))` } as React.CSSProperties}
      className={cn(
        getTreeRowClassName({
          isSelected,
          treeHasFocus: controller.treeHasFocus,
          isOver,
          canAcceptDrop,
          isDragging,
          isActiveItem,
          isRenaming,
          isCoarse,
        }),
        studyMaterialsTreeRowVariants,
      )}
      onPointerEnter={materialPreloadHandlers.onPointerEnter}
      onPointerLeave={materialPreloadHandlers.onPointerLeave}
      onTouchStart={materialPreloadHandlers.onTouchStart}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      onContextMenu={() => controller.select(node)}
      onFocus={(event) => {
        materialPreloadHandlers.onFocus(event);
        controller.select(node);
      }}
      onKeyDown={(event) => controller.handleKeyDown(event, node)}
    >
      <TreeRowDragHandle
        visible={!isRenaming && !isDragDisabled}
        disabled={pendingMoveForDrag || isDragDisabled}
        isDragging={isDragging}
        isCoarse={isCoarse}
        dragProps={handleDragProps}
        onSelect={() => controller.select(node)}
      />
      {createElement(getTreeIcon(node, isOpen), {
        className: cn(
          "size-(--tree-icon-size) shrink-0",
          isAncestorOnlyFolder && "text-muted-foreground",
        ),
        strokeWidth: 1.7,
      })}
      <TreeRowLabel node={node} isRenaming={isRenaming} muted={isAncestorOnlyFolder} />
      <MobileTreeRowActions
        node={node}
        visible={!isRenaming}
        isPending={pending.isPending}
        pendingRename={pending.pendingRename}
        pendingDuplicate={pending.pendingDuplicate}
        pendingMove={pending.pendingMove}
        pendingDelete={pending.pendingDelete}
      />
    </div>
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger data-slot="study-materials-tree-row-trigger" render={row} />
      <RowMenu node={node} />
    </ContextMenu>
  );
}

function useTreeRowPendingCommands(nodeId: string, pendingKeys: Set<string>) {
  const pendingRename = pendingKeys.has(
    getCommandPendingKey({ type: "renameItem", id: nodeId, name: "" }),
  );
  const pendingDuplicate = pendingKeys.has(
    getCommandPendingKey({ type: "duplicateMaterial", id: nodeId }),
  );
  const pendingMove = pendingKeys.has(
    getCommandPendingKey({ type: "moveItem", id: nodeId, targetFolderId: null }),
  );
  const pendingDelete = pendingKeys.has(getCommandPendingKey({ type: "deleteItem", id: nodeId }));
  const isPending = pendingRename || pendingDuplicate || pendingMove || pendingDelete;

  return {
    pendingRename,
    pendingDuplicate,
    pendingMove,
    pendingDelete,
    isPending,
  };
}

type TreeRowDragHandleProps = {
  visible: boolean;
  disabled: boolean;
  isDragging: boolean;
  isCoarse: boolean;
  dragProps: Record<string, unknown>;
  onSelect: () => void;
};

function TreeRowDragHandle({
  visible,
  disabled,
  isDragging,
  isCoarse,
  dragProps,
  onSelect,
}: TreeRowDragHandleProps) {
  const { t } = useTranslation("tree");
  if (!visible) return null;
  const handlePointerDown = dragProps.onPointerDown as
    | ((event: React.PointerEvent) => void)
    | undefined;
  return (
    <button
      type="button"
      data-slot="study-materials-tree-drag-handle"
      aria-label={t("row.dragHandle")}
      tabIndex={-1}
      disabled={disabled}
      className={cn(
        "shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-none disabled:opacity-50",
        "hidden [@media(pointer:coarse)]:flex touch-manipulation select-none",
        isDragging && "opacity-50",
      )}
      {...dragProps}
      onPointerDown={(event) => {
        event.stopPropagation();
        if (isCoarse) {
          (event.currentTarget.closest('[role="treeitem"]') as HTMLElement | null)?.focus();
          onSelect();
        }
        handlePointerDown?.(event);
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <GripVertical className="size-3.5" />
    </button>
  );
}

function TreeRowLabel({
  node,
  isRenaming,
  muted,
}: {
  node: TreeNode;
  isRenaming: boolean;
  muted?: boolean;
}) {
  const controller = useTreeControllerContext();
  if (isRenaming) {
    return (
      <InlineRename
        initialValue={node.name}
        onCancel={() => controller.cancelRename(node.id, node.name)}
        onCommit={(value) => controller.commitRename(node.id, value)}
      />
    );
  }
  return (
    <span
      className={cn("flex-1 whitespace-nowrap leading-none", muted && "text-muted-foreground")}
      title={node.name}
    >
      <HighlightMatch text={node.name} query={controller.searchQuery} />
    </span>
  );
}
