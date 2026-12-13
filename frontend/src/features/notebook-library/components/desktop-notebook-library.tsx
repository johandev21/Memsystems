import { useMemo, type ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  pointerWithin,
  type CollisionDetection,
} from "@dnd-kit/core";
import { useTranslation } from "react-i18next";
import { useLibraryInteractions } from "../hooks/use-library-interactions";
import {
  createLibraryAnnouncements,
  type useNotebookLibraryController,
} from "../hooks/use-notebook-library-controller";
import type { LibraryFolder, LibraryNotebook } from "../model/types";
import { CreateMenu } from "./create-menu";
import { FolderLibrary } from "./folder-library";
import { FolderPreview, NotebookPreview } from "./library-cards";

const libraryCollisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

export interface DesktopNotebookLibraryProps {
  controller: ReturnType<typeof useNotebookLibraryController>;
  contentWrapper: (children: ReactNode) => ReactNode;
}

export function DesktopNotebookLibrary({
  controller,
  contentWrapper,
}: DesktopNotebookLibraryProps) {
  const { t } = useTranslation("notebooks");
  const {
    folders,
    notebooks,
    activeFolderId,
    sortKey,
    draft,
    selectedKey,
    setSelectedKey,
    handleExportNotebook,
    handleCreateFolderMobile,
    handleCreateNotebookMobile,
    handleTriggerImport,
    beginCreateFolder,
    beginCreateNotebook,
    commitDraft,
    cancelDraft,
    openFolder,
    handleSortChange,
    requestRemoveFolder,
    requestRemoveNotebook,
    openNotebook,
    mutations,
  } = controller;

  const announcements = useMemo(
    () => createLibraryAnnouncements(folders, notebooks, t),
    [folders, notebooks, t],
  );

  const interaction = useLibraryInteractions({
    folders,
    notebooks,
    onMoveFolder: (folderId, parentId) => {
      void mutations.updateFolder(folderId, { parentId });
    },
    onMoveNotebook: (notebookId, folderId) => {
      void mutations.updateNotebook(notebookId, { folderId });
    },
  });

  return (
    <>
      <section className="hidden sm:flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between w-full">
        <div className="flex flex-col gap-2">
          <h1 className="max-w-md font-heading text-2xl leading-snug font-semibold tracking-tight text-foreground">
            {t("library.heroTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("library.heroSubtitle")}</p>
        </div>
        <CreateMenu
          onCreateNotebook={beginCreateNotebook}
          onCreateFolder={beginCreateFolder}
          onImportNotebook={handleTriggerImport}
        />
      </section>
      <DndContext
        sensors={interaction.sensors}
        collisionDetection={libraryCollisionDetection}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t("library.dnd.instructions") },
        }}
        onDragStart={interaction.handleDragStart}
        onDragOver={interaction.handleDragOver}
        onDragEnd={interaction.handleDragEnd}
        onDragCancel={interaction.cancelDrag}
      >
        {contentWrapper(
          <FolderLibrary
            folders={folders}
            notebooks={notebooks}
            activeFolderId={activeFolderId}
            sortKey={sortKey}
            onSortChange={handleSortChange}
            draftId={draft?.id ?? null}
            draftClientId={draft?.clientId ?? null}
            selectedKey={selectedKey}
            onCommitDraft={commitDraft}
            onCancelDraft={cancelDraft}
            onSelectItem={setSelectedKey}
            onOpenFolder={openFolder}
            onRenameFolder={(id, name) => void mutations.updateFolder(id, { name })}
            onRemoveFolder={requestRemoveFolder}
            onRemoveNotebook={requestRemoveNotebook}
            onOpenNotebook={openNotebook}
            onUpdateNotebook={(id, patch) => void mutations.updateNotebook(id, patch)}
            onCreateFolder={beginCreateFolder}
            onCreateNotebook={beginCreateNotebook}
            onCreateFolderNamed={handleCreateFolderMobile}
            onCreateNotebookNamed={handleCreateNotebookMobile}
            onExportNotebook={handleExportNotebook}
            onImportNotebook={handleTriggerImport}
          />,
        )}
        <LibraryDragOverlay
          notebook={interaction.draggedNotebook ?? null}
          folder={interaction.draggedFolder ?? null}
          folderNotebooks={interaction.draggedFolderNotebooks}
          overFolder={interaction.isOverFolder}
          overBreadcrumb={interaction.isOverBreadcrumb}
        />
      </DndContext>
    </>
  );
}

function LibraryDragOverlay({
  notebook,
  folder,
  folderNotebooks,
  overFolder,
  overBreadcrumb,
}: {
  notebook: LibraryNotebook | null;
  folder: LibraryFolder | null;
  folderNotebooks: LibraryNotebook[];
  overFolder: boolean;
  overBreadcrumb: boolean;
}) {
  return (
    <DragOverlay dropAnimation={null}>
      {notebook ? (
        <NotebookPreview
          notebook={notebook}
          overFolder={overFolder}
          overBreadcrumb={overBreadcrumb}
        />
      ) : folder ? (
        <FolderPreview
          folder={folder}
          notebooks={folderNotebooks}
          overFolder={overFolder}
          overBreadcrumb={overBreadcrumb}
        />
      ) : null}
    </DragOverlay>
  );
}
