import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { useNotebookLibraryController } from "../hooks/use-notebook-library-controller";
import { childFolders } from "../model/folder-hierarchy";
import { sortLibraryItems, toLibraryItems, type LibrarySortKey } from "../model/library-sort";
import { MobileLibraryView } from "./mobile-library-view";

export interface MobileNotebookLibraryProps {
  controller: ReturnType<typeof useNotebookLibraryController>;
  contentWrapper: (children: ReactNode) => ReactNode;
}

export function MobileNotebookLibrary({
  controller,
  contentWrapper,
}: MobileNotebookLibraryProps) {
  const { t, i18n } = useTranslation("notebooks");
  const locale = i18n.resolvedLanguage;
  const {
    folders,
    notebooks,
    activeFolderId,
    sortKey,
    handleExportNotebook,
    handleCreateFolderMobile,
    handleCreateNotebookMobile,
    handleTriggerImport,
    beginCreateFolder,
    beginCreateNotebook,
    openFolder,
    handleSortChange,
    requestRemoveFolder,
    requestRemoveNotebook,
    openNotebook,
    mutations,
  } = controller;

  const sortOptions: { value: LibrarySortKey; label: string; description: string }[] = useMemo(
    () => [
      {
        value: "name",
        label: t("library.sort.name"),
        description: t("library.sort.nameDescription"),
      },
      {
        value: "updatedAt",
        label: t("library.sort.updatedAt"),
        description: t("library.sort.updatedAtDescription"),
      },
      {
        value: "createdAt",
        label: t("library.sort.createdAt"),
        description: t("library.sort.createdAtDescription"),
      },
    ],
    [t],
  );

  const items = useMemo(() => {
    const visible =
      activeFolderId === null
        ? toLibraryItems(
            childFolders(folders, null),
            notebooks.filter((notebook) => notebook.folderId === null),
          )
        : toLibraryItems(
            childFolders(folders, activeFolderId),
            notebooks.filter((notebook) => notebook.folderId === activeFolderId),
          );
    return sortLibraryItems(visible, sortKey, locale);
  }, [activeFolderId, folders, notebooks, sortKey, locale]);

  const activeFolder = folders.find((folder) => folder.id === activeFolderId);
  const emptyState = activeFolder
    ? {
        title: t("library.emptyFolderTitle"),
        description: t("library.emptyFolderDescription"),
      }
    : {
        title: t("library.emptyLibraryTitle"),
        description: t("library.emptyLibraryDescription"),
      };

  return (
    <>
      {contentWrapper(
        <div className="flex flex-col gap-4 w-full">
          <div className="w-full">
            <MobileLibraryView
              folders={folders}
              notebooks={notebooks}
              items={items}
              activeFolderId={activeFolderId}
              sortKey={sortKey}
              sortOptions={sortOptions}
              onSortChange={handleSortChange}
              onOpenFolder={openFolder}
              onOpenNotebook={openNotebook}
              onRenameFolder={(id, name) => void mutations.updateFolder(id, { name })}
              onRemoveFolder={requestRemoveFolder}
              onRemoveNotebook={requestRemoveNotebook}
              onUpdateNotebook={(id, patch) => void mutations.updateNotebook(id, patch)}
              onCreateFolder={beginCreateFolder}
              onCreateNotebook={beginCreateNotebook}
              onCreateFolderNamed={handleCreateFolderMobile}
              onCreateNotebookNamed={handleCreateNotebookMobile}
              emptyState={emptyState}
              onExportNotebook={handleExportNotebook}
              onImportNotebook={handleTriggerImport}
            />
          </div>
        </div>,
      )}
    </>
  );
}
