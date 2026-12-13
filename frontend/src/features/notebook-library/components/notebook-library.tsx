import { lazy, Suspense, type ReactNode } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { EmptyState } from "@/shared/components/ui/empty-state";
import { Spinner } from "@/shared/components/ui/spinner";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { useNotebookLibraryController } from "../hooks/use-notebook-library-controller";
import type { LibraryFolder, LibraryNotebook } from "../model/types";
import { LibraryGridSkeleton } from "./library-skeleton";

const ConfirmDeleteDialog = lazy(() =>
  import("@/shared/components/ui/confirm-delete-dialog").then((m) => ({
    default: m.ConfirmDeleteDialog,
  })),
);

const DesktopNotebookLibrary = lazy(() =>
  import("./desktop-notebook-library").then((m) => ({ default: m.DesktopNotebookLibrary })),
);
const MobileNotebookLibrary = lazy(() =>
  import("./mobile-notebook-library").then((m) => ({ default: m.MobileNotebookLibrary })),
);

export function NotebookLibrary() {
  const isMobile = useMediaQuery("(max-width: 639px)");
  const controller = useNotebookLibraryController();
  const {
    isLoading,
    isError,
    isRefetching,
    refetch,
    pendingDelete,
    setPendingDelete,
    pendingFolderDelete,
    setPendingFolderDelete,
    isDeleting,
    importInputRef,
    handleImportFileChange,
    confirmRemoveFolder,
    confirmRemoveNotebook,
  } = controller;

  const wrapContent = (children: ReactNode) => (
    <LibraryContent
      isLoading={isLoading}
      isError={isError}
      isRefetching={isRefetching}
      onRetry={() => void refetch()}
    >
      {children}
    </LibraryContent>
  );

  return (
    <div className="notebook-library flex flex-col w-full">
      <input
        ref={importInputRef}
        type="file"
        accept=".memsys,application/zip"
        className="hidden"
        onChange={(e) => void handleImportFileChange(e)}
      />
      <Suspense fallback={<LibraryGridSkeleton />}>
        {isMobile ? (
          <MobileNotebookLibrary controller={controller} contentWrapper={wrapContent} />
        ) : (
          <DesktopNotebookLibrary controller={controller} contentWrapper={wrapContent} />
        )}
      </Suspense>
      {(pendingDelete !== null || pendingFolderDelete !== null) && (
        <Suspense fallback={null}>
          <LibraryDeleteDialogs
            notebook={pendingDelete}
            folder={pendingFolderDelete}
            isDeleting={isDeleting}
            onCloseNotebook={() => setPendingDelete(null)}
            onCloseFolder={() => setPendingFolderDelete(null)}
            onConfirmNotebook={() => void confirmRemoveNotebook()}
            onConfirmFolder={() => void confirmRemoveFolder()}
          />
        </Suspense>
      )}
    </div>
  );
}

function LibraryDeleteDialogs({
  notebook,
  folder,
  isDeleting,
  onCloseNotebook,
  onCloseFolder,
  onConfirmNotebook,
  onConfirmFolder,
}: {
  notebook: LibraryNotebook | null;
  folder: LibraryFolder | null;
  isDeleting: boolean;
  onCloseNotebook: () => void;
  onCloseFolder: () => void;
  onConfirmNotebook: () => void;
  onConfirmFolder: () => void;
}) {
  const { t } = useTranslation("notebooks");
  return (
    <>
      <ConfirmDeleteDialog
        open={notebook !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) onCloseNotebook();
        }}
        title={t("library.removeNotebook")}
        description={t("library.removeNotebookConfirm", { title: notebook?.title ?? "" })}
        isLoading={isDeleting}
        onConfirm={onConfirmNotebook}
      />
      <ConfirmDeleteDialog
        open={folder !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) onCloseFolder();
        }}
        title={t("library.removeFolder")}
        description={t("library.removeFolderConfirm", { name: folder?.name ?? "" })}
        isLoading={isDeleting}
        onConfirm={onConfirmFolder}
      />
    </>
  );
}

function LibraryContent({
  isLoading,
  isError,
  isRefetching,
  onRetry,
  children,
}: {
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation("notebooks");
  if (isLoading) {
    return <LibraryGridSkeleton />;
  }
  if (isError) {
    return (
      <EmptyState
        icon={<CloudOff className="size-7 text-muted-foreground" />}
        title={t("library.loadFailedTitle")}
        description={t("library.loadFailedDescription")}
      >
        <Button onClick={onRetry} disabled={isRefetching} size="sm" className="cursor-pointer">
          {isRefetching ? <Spinner className="mr-2" /> : <RefreshCw className="mr-2 size-4" />}
          {t("library.retry")}
        </Button>
      </EmptyState>
    );
  }
  return <>{children}</>;
}
