import { useCallback, useRef, useState, type ReactNode } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Download, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/shared/components/ui/context-menu";
import { chatMessagesQueryOptions } from "@/features/notebook-chat/api/chat";
import { notebookQueryOptions } from "@/features/notebooks/api/notebooks";
import { sourceSummaryQueryOptions } from "@/features/sources/api/sources";
import { studyMaterialsQueryOptions } from "@/features/study-material-viewer/api/study-materials";
import { cn } from "@/shared/utils/cn";
import { canSpeculativelyPreload } from "@/shared/utils/lazy-preload";
import { getFolderCovers } from "../model/artwork-assets";
import { isTempId } from "../model/temp-id";
import type { CoverVariants } from "../model/types";
import { formatDisplayTitle, MAX_TITLE_LENGTH } from "../model/title";
import { useFittedFolderTitle } from "../hooks/use-fitted-folder-title";
import {
  EmptyFolderArtwork,
  SingleFolderArtwork,
  DoubleFolderArtwork,
  ManyFolderArtwork,
  CoveredNotebookArtwork,
  EmptyNotebookArtwork,
} from "./exported-artwork";
import { InlineEditableText } from "./inline-editable-text";

type FolderRef = { id: string; name: string };
type NotebookCover = {
  id: string;
  title: string;
  coverUrl: string | null;
  coverVariants?: CoverVariants | null;
};

export type FolderCardProps = {
  folder: FolderRef;
  notebooks: NotebookCover[];
  priority?: boolean;
  selected?: boolean;
  autoEdit?: boolean;
  onSelect?: () => void;
  onOpen: () => void;
  onRename: (name: string) => void;
  onCancelEdit?: () => void;
  onDismissEdit?: (name: string) => void;
  onRemove: () => void;
};

export type NotebookCardProps = {
  notebook: {
    id: string;
    title: string;
    description: string;
    icon?: string;
    coverUrl: string | null;
    coverVariants?: CoverVariants | null;
    folderId: string | null;
  };
  selected?: boolean;
  priority?: boolean;
  autoEdit?: boolean;
  onSelect?: () => void;
  onOpen: () => void;
  onRename: (name: string) => void;
  onCancelEdit?: () => void;
  onDismissEdit?: (name: string) => void;
  onRemove: () => void;
  onExport?: () => void;
};

export type NotebookPreviewProps = {
  notebook: { title: string; icon?: string; coverUrl: string | null; coverVariants?: CoverVariants | null };
  overFolder?: boolean;
  overBreadcrumb?: boolean;
};

export type FolderPreviewProps = {
  folder: FolderRef;
  notebooks: NotebookCover[];
  overFolder?: boolean;
  overBreadcrumb?: boolean;
};

export function FolderCard({
  folder,
  notebooks,
  priority,
  selected,
  autoEdit,
  onSelect,
  onOpen,
  onRename,
  onCancelEdit,
  onDismissEdit,
  onRemove,
}: FolderCardProps) {
  const { t } = useTranslation("notebooks");
  const {
    setNodeRef: setDropRef,
    isOver,
    active,
  } = useDroppable({
    id: `folder:${folder.id}`,
    data: { folderId: folder.id },
  });
  const activeData = active?.data.current;
  const isValidDropTarget =
    isOver &&
    ((activeData?.kind === "notebook" && typeof activeData.notebookId === "string") ||
      (activeData?.kind === "folder" &&
        typeof activeData.folderId === "string" &&
        activeData.folderId !== folder.id));
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({ id: `folder:${folder.id}`, data: { kind: "folder", folderId: folder.id } });
  const {
    beginRename,
    cardRef,
    editRequest,
    handleOpen,
    handleTitleEditingChange,
    titleEditingRef,
  } = useCardTitleEditing({ autoEdit, onOpen });

  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <div
            ref={(node) => {
              setDropRef(node);
              setDragRef(node);
              cardRef.current = node;
            }}
            {...attributes}
            role={attributes.role}
            {...listeners}
            className={cn("library-folder-card", isDragging && "library-notebook-card--dragging")}
            data-selected={selected ? "true" : undefined}
            data-drop-target={isValidDropTarget ? "true" : undefined}
            onClick={() => {
              if (!titleEditingRef.current) onSelect?.();
            }}
            onContextMenu={() => onSelect?.()}
            onDoubleClick={handleOpen}
            tabIndex={0}
            aria-label={t("library.folderCardAria", {
              name: folder.name,
              count: notebooks.length,
            })}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" && !titleEditingRef.current) onOpen();
              if (event.key === "F2") beginRename();
              listeners?.onKeyDown?.(event);
            }}
          />
        }
      >
        <FolderArtwork
          title={folder.name}
          notebooks={notebooks}
          priority={priority}
          onRename={onRename}
          onCancelEdit={onCancelEdit}
          onDismissEdit={onDismissEdit}
          onEditingChange={handleTitleEditingChange}
          editRequest={editRequest}
          ariaLabel={t("library.folder")}
        />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={beginRename}>
          <Pencil />
          {t("library.rename")}
        </ContextMenuItem>
        <ContextMenuItem variant="destructive" onClick={onRemove}>
          <Trash2 />
          {t("library.removeFolder")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function NotebookCard({
  notebook,
  priority,
  selected,
  autoEdit,
  onSelect,
  onOpen,
  onRename,
  onCancelEdit,
  onDismissEdit,
  onRemove,
  onExport,
}: NotebookCardProps) {
  const { t } = useTranslation("notebooks");
  const { attributes, listeners, isDragging, setNodeRef } = useDraggable({
    id: `notebook:${notebook.id}`,
    data: { kind: "notebook", notebookId: notebook.id },
  });
  const prefetch = usePrefetchNotebookCard(notebook.id);
  const {
    beginRename,
    cardRef,
    editRequest,
    handleOpen,
    handleTitleEditingChange,
    titleEditingRef,
  } = useCardTitleEditing({ autoEdit, onOpen });

  const titleSlot = (
    <InlineEditableText
      value={notebook.title}
      onSave={onRename}
      onCancel={onCancelEdit}
      onDismiss={onDismissEdit}
      onEditingChange={handleTitleEditingChange}
      ariaLabel={t("library.notebook")}
      editRequest={editRequest}
      autoSize
      maxLength={MAX_TITLE_LENGTH}
      tooltip={notebook.title}
      className="library-artwork__title-editor"
      inputClassName="library-notebook-title-input"
    >
      <span>{formatDisplayTitle(notebook.title)}</span>
    </InlineEditableText>
  );
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <div
            ref={(node) => {
              setNodeRef(node);
              cardRef.current = node;
            }}
            {...attributes}
            role={attributes.role}
            {...listeners}
            className={cn("library-notebook-card", isDragging && "library-notebook-card--dragging")}
            data-selected={selected ? "true" : undefined}
            onMouseEnter={prefetch}
            onFocus={prefetch}
            onClick={() => {
              if (!titleEditingRef.current) onSelect?.();
            }}
            onContextMenu={() => onSelect?.()}
            onDoubleClick={handleOpen}
            tabIndex={0}
            aria-label={notebook.title}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" && !titleEditingRef.current) onOpen();
              if (event.key === "F2") beginRename();
              listeners?.onKeyDown?.(event);
            }}
          />
        }
      >
        <NotebookArtwork notebook={notebook} titleSlot={titleSlot} priority={priority} />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={beginRename}>
          <Pencil />
          {t("library.rename")}
        </ContextMenuItem>
        {onExport && (
          <ContextMenuItem onClick={onExport}>
            <Download />
            {t("library.exportNotebook")}
          </ContextMenuItem>
        )}
        <ContextMenuItem variant="destructive" onClick={onRemove}>
          <Trash2 />
          {t("library.removeNotebook")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function NotebookPreview({
  notebook,
  overFolder,
  overBreadcrumb,
}: NotebookPreviewProps) {
  const { t } = useTranslation("notebooks");
  return (
    <div
      className={cn(
        "library-notebook-preview",
        overBreadcrumb
          ? "library-drag-preview--over-breadcrumb"
          : overFolder && "library-drag-preview--over-folder",
      )}
      aria-label={t("library.moving", { name: notebook.title })}
    >
      <NotebookArtwork notebook={notebook} />
    </div>
  );
}

export function FolderPreview({
  folder,
  notebooks,
  overFolder,
  overBreadcrumb,
}: FolderPreviewProps) {
  const { t } = useTranslation("notebooks");
  return (
    <div
      className={cn(
        "library-folder-card library-folder-preview",
        overBreadcrumb
          ? "library-drag-preview--over-breadcrumb"
          : overFolder && "library-drag-preview--over-folder",
      )}
      aria-label={t("library.moving", { name: folder.name })}
    >
      <FolderArtwork
        title={folder.name}
        notebooks={notebooks}
        onRename={() => {}}
        editRequest={0}
        ariaLabel={t("library.folder")}
      />
    </div>
  );
}

function FolderArtwork({
  title,
  notebooks,
  priority,
  onRename,
  onCancelEdit,
  onDismissEdit,
  onEditingChange,
  editRequest,
  ariaLabel,
}: {
  title: string;
  notebooks: NotebookCover[];
  priority?: boolean;
  onRename: (name: string) => void;
  onCancelEdit?: () => void;
  onDismissEdit?: (name: string) => void;
  onEditingChange?: (editing: boolean) => void;
  editRequest: number;
  ariaLabel: string;
}) {
  const covers = getFolderCovers(notebooks);
  const titleFontSize = useFittedFolderTitle(title);
  const titleSlot = (
    <InlineEditableText
      value={title}
      onSave={onRename}
      onCancel={onCancelEdit}
      onDismiss={onDismissEdit}
      onEditingChange={onEditingChange}
      ariaLabel={ariaLabel}
      editRequest={editRequest}
      maxLength={MAX_TITLE_LENGTH}
      tooltip={title}
      className="library-artwork__title-editor"
      inputClassName="library-artwork__title-input"
    >
      <span>{title}</span>
    </InlineEditableText>
  );
  const props = { title, titleFontSize, titleSlot, priority };
  return (
    <span className="library-artwork">
      {notebooks.length === 0 ? (
        <EmptyFolderArtwork {...props} />
      ) : notebooks.length === 1 ? (
        <SingleFolderArtwork {...props} covers={covers} />
      ) : notebooks.length === 2 ? (
        <DoubleFolderArtwork {...props} covers={covers} />
      ) : (
        <ManyFolderArtwork {...props} covers={covers} extraCount={notebooks.length - 2} />
      )}
    </span>
  );
}

function NotebookArtwork({
  notebook,
  titleSlot,
  priority,
}: NotebookPreviewProps & { titleSlot?: ReactNode; priority?: boolean }) {
  return (
    <span className="library-artwork">
      {notebook.coverUrl ? (
        <CoveredNotebookArtwork
          title={notebook.title}
          icon={notebook.icon}
          coverUrl={notebook.coverUrl}
          coverVariants={notebook.coverVariants}
          titleSlot={titleSlot}
          priority={priority}
        />
      ) : (
        <EmptyNotebookArtwork title={notebook.title} icon={notebook.icon} titleSlot={titleSlot} />
      )}
    </span>
  );
}

function usePrefetchNotebookCard(notebookId: string) {
  const queryClient = useQueryClient();
  const router = useRouter({ warn: false });
  return useCallback(() => {
    if (isTempId(notebookId) || !canSpeculativelyPreload("hover")) return;
    if (router?.preloadRoute) {
      void router
        .preloadRoute({ to: "/notebooks/$notebookId", params: { notebookId } })
        .catch(() => {});
    }
    void queryClient.prefetchQuery(notebookQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(chatMessagesQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(sourceSummaryQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(studyMaterialsQueryOptions(notebookId)).catch(() => {});
  }, [notebookId, queryClient, router]);
}

function useCardTitleEditing({ autoEdit, onOpen }: { autoEdit?: boolean; onOpen: () => void }) {
  const [editRequest, requestEdit] = useState(autoEdit ? 1 : 0);
  const editingTitleRef = useRef(Boolean(autoEdit));
  const openSuppressedUntilRef = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const handleTitleEditingChange = useCallback((editing: boolean) => {
    const wasEditing = editingTitleRef.current;
    editingTitleRef.current = editing;
    if (!wasEditing || editing) return;
    openSuppressedUntilRef.current = Date.now() + 500;
    if (document.activeElement === document.body) cardRef.current?.focus();
  }, []);

  const beginRename = useCallback(() => {
    editingTitleRef.current = true;
    requestEdit((value) => value + 1);
  }, []);

  const handleOpen = useCallback(() => {
    if (editingTitleRef.current || Date.now() < openSuppressedUntilRef.current) return;
    onOpen();
  }, [onOpen]);

  return {
    beginRename,
    cardRef,
    editRequest,
    handleOpen,
    handleTitleEditingChange,
    titleEditingRef: editingTitleRef,
  };
}
