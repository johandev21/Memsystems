import { Suspense } from "react";
import { Folder, Notebook, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { lazyWithPreload } from "@/shared/utils/lazy-preload";
import { useMobileLibraryActions } from "../hooks/use-mobile-library-actions";
import { folderAncestors } from "../model/folder-hierarchy";
import type { LibraryItem, LibrarySortKey } from "../model/library-sort";
import { MAX_TITLE_LENGTH } from "../model/title";
import type { LibraryFolder, LibraryNotebook } from "../model/types";
import { MobileLibraryHeader } from "./mobile-library-header";
import { MobileFolderTile, MobileNotebookTile } from "./mobile-library-tiles";

const MobileCreatePromptDrawer = lazyWithPreload(
  () =>
    import("@/shared/components/ui/mobile-create-prompt-drawer").then((m) => ({
      default: m.MobileCreatePromptDrawer,
    })),
  { namespaces: ["notebooks"] },
);
const MobileActionDrawer = lazyWithPreload(
  () => import("./mobile-action-drawer").then((m) => ({ default: m.MobileActionDrawer })),
  { namespaces: ["notebooks"] },
);
const MobileCreateDrawer = lazyWithPreload(
  () => import("./mobile-create-drawer").then((m) => ({ default: m.MobileCreateDrawer })),
  { namespaces: ["notebooks"] },
);
const MobileMoveDrawer = lazyWithPreload(
  () => import("./mobile-move-drawer").then((m) => ({ default: m.MobileMoveDrawer })),
  { namespaces: ["notebooks"] },
);
const MobileRenameDrawer = lazyWithPreload(
  () => import("./mobile-rename-drawer").then((m) => ({ default: m.MobileRenameDrawer })),
  { namespaces: ["notebooks"] },
);

export interface MobileLibraryViewProps {
  folders: LibraryFolder[];
  notebooks: LibraryNotebook[];
  items: LibraryItem[];
  activeFolderId: string | null;
  sortKey: LibrarySortKey;
  sortOptions: { value: LibrarySortKey; label: string; description: string }[];
  onSortChange: (sortKey: LibrarySortKey) => void;
  onOpenFolder: (id: string | null) => void;
  onOpenNotebook: (id: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onRemoveFolder: (id: string) => void;
  onRemoveNotebook: (id: string) => void;
  onUpdateNotebook: (
    id: string,
    patch: { title?: string; description?: string; folderId?: string | null },
  ) => void;
  onCreateFolder?: () => void;
  onCreateNotebook?: () => void;
  onCreateFolderNamed?: (name: string) => void | Promise<unknown>;
  onCreateNotebookNamed?: (title: string) => void | Promise<unknown>;
  emptyState: { title: string; description: string };
  onExportNotebook?: (id: string, title: string) => void;
  onImportNotebook?: () => void;
}

export function MobileLibraryView({
  folders,
  items,
  activeFolderId,
  sortKey,
  sortOptions,
  onSortChange,
  onOpenFolder,
  onOpenNotebook,
  onRenameFolder,
  onRemoveFolder,
  onRemoveNotebook,
  onUpdateNotebook,
  onCreateFolder,
  onCreateNotebook,
  onCreateFolderNamed,
  onCreateNotebookNamed,
  emptyState,
  onExportNotebook,
  onImportNotebook,
}: MobileLibraryViewProps) {
  const { t } = useTranslation("notebooks");
  const activeFolder = folders.find((folder) => folder.id === activeFolderId);
  const breadcrumbs = folderAncestors(folders, activeFolderId);
  const parentFolder = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;

  const actions = useMobileLibraryActions({
    onRenameFolder,
    onRemoveFolder,
    onRemoveNotebook,
    onUpdateNotebook,
    onCreateFolderNamed,
    onCreateNotebookNamed,
    onExportNotebook,
  });
  const createPreloadHandlers = usePreloadHandlers([
    MobileCreateDrawer,
    MobileCreatePromptDrawer,
  ]);
  const itemActionPreloadHandlers = usePreloadHandlers([
    MobileActionDrawer,
    MobileRenameDrawer,
    MobileMoveDrawer,
  ]);

  return (
    <div className="flex flex-col gap-4 px-2 pb-24 w-full">
      <MobileLibraryHeader
        activeFolder={activeFolder}
        parentFolder={parentFolder}
        sortKey={sortKey}
        sortOptions={sortOptions}
        onSortChange={onSortChange}
        onOpenFolder={onOpenFolder}
      />

      {items.length === 0 ? (
        <MobileLibraryEmptyState
          title={emptyState.title}
          description={emptyState.description}
          hasActiveFolder={Boolean(activeFolderId)}
        />
      ) : (
        <div className="contents" {...itemActionPreloadHandlers}>
          <MobileLibraryItemList
            items={items}
            onOpenFolder={onOpenFolder}
            onOpenNotebook={onOpenNotebook}
            onOpenActions={actions.openActionDrawer}
          />
        </div>
      )}

      {actions.activeItem !== null && !actions.isRenameOpen && !actions.isMoveOpen && (
        <Suspense fallback={null}>
          <MobileActionDrawer
            item={actions.activeItem}
            isOpen
            onClose={actions.closeActionDrawer}
            onStartRename={actions.startRename}
            onStartMove={() => actions.setIsMoveOpen(true)}
            onDelete={actions.deleteItem}
            onExport={actions.exportActiveItem}
          />
        </Suspense>
      )}

      {actions.isRenameOpen && (
        <Suspense fallback={null}>
          <MobileRenameDrawer
            item={actions.activeItem}
            isOpen={actions.isRenameOpen}
            value={actions.renameValue}
            onOpenChange={actions.setIsRenameOpen}
            onChangeValue={actions.setRenameValue}
            onConfirm={actions.confirmRename}
          />
        </Suspense>
      )}

      {actions.isMoveOpen && (
        <Suspense fallback={null}>
          <MobileMoveDrawer
            item={actions.activeItem}
            isOpen={actions.isMoveOpen}
            folders={folders}
            onOpenChange={actions.setIsMoveOpen}
            onSelectFolder={actions.moveNotebook}
          />
        </Suspense>
      )}

      {(onCreateNotebookNamed || onCreateNotebook || onCreateFolderNamed || onCreateFolder || onImportNotebook) &&
        !actions.isCreateOpen && (
          <button
            type="button"
            {...createPreloadHandlers}
            data-slot="mobile-create-fab"
            onClick={() => actions.setIsCreateOpen(true)}
            aria-label={t("library.create.aria")}
            className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-5 z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95 transition-transform duration-100 ease-out touch-manipulation cursor-pointer"
          >
            <Plus className="size-6 stroke-2" />
          </button>
        )}

      {actions.isCreateOpen && (
        <Suspense fallback={null}>
          <MobileCreateDrawer
            isOpen={actions.isCreateOpen}
            onOpenChange={actions.setIsCreateOpen}
            onCreateNotebook={onCreateNotebookNamed ? actions.startCreateNotebook : onCreateNotebook}
            onCreateFolder={onCreateFolderNamed ? actions.startCreateFolder : onCreateFolder}
            onImportNotebook={onImportNotebook}
          />
        </Suspense>
      )}

      {actions.isCreateFolderOpen && (
        <Suspense fallback={null}>
          <MobileCreatePromptDrawer
            open={actions.isCreateFolderOpen}
            onOpenChange={actions.setIsCreateFolderOpen}
            title={t("library.create.newFolder", "New folder")}
            placeholder={t("library.create.folderPlaceholder", "Folder name")}
            maxLength={MAX_TITLE_LENGTH}
            onConfirm={actions.confirmCreateFolder}
            isSubmitting={actions.isSubmittingCreate}
          />
        </Suspense>
      )}

      {actions.isCreateNotebookOpen && (
        <Suspense fallback={null}>
          <MobileCreatePromptDrawer
            open={actions.isCreateNotebookOpen}
            onOpenChange={actions.setIsCreateNotebookOpen}
            title={t("library.create.newNotebook", "New notebook")}
            placeholder={t("library.create.notebookPlaceholder", "Notebook title")}
            maxLength={MAX_TITLE_LENGTH}
            onConfirm={actions.confirmCreateNotebook}
            isSubmitting={actions.isSubmittingCreate}
          />
        </Suspense>
      )}
    </div>
  );
}

function MobileLibraryEmptyState({
  title,
  description,
  hasActiveFolder,
}: {
  title: string;
  description: string;
  hasActiveFolder: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 py-12 px-4 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground">
        {hasActiveFolder ? <Folder className="size-6" /> : <Notebook className="size-6" />}
      </div>
      <p className="text-base font-medium text-foreground">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground max-w-xs">{description}</p>
    </div>
  );
}

function MobileLibraryItemList({
  items,
  onOpenFolder,
  onOpenNotebook,
  onOpenActions,
}: {
  items: LibraryItem[];
  onOpenFolder: (id: string | null) => void;
  onOpenNotebook: (id: string) => void;
  onOpenActions: (item: LibraryItem) => void;
}) {
  return (
    <ul className="flex flex-col gap-3.5 w-full">
      {items.map((item) =>
        item.kind === "folder" ? (
          <MobileFolderTile
            key={`folder:${item.folder.id}`}
            folder={item.folder}
            onOpen={() => onOpenFolder(item.folder.id)}
            onActions={() => onOpenActions(item)}
          />
        ) : (
          <MobileNotebookTile
            key={`notebook:${item.notebook.id}`}
            notebook={item.notebook}
            onOpen={() => onOpenNotebook(item.notebook.id)}
            onActions={() => onOpenActions(item)}
          />
        ),
      )}
    </ul>
  );
}
