import { Suspense } from "react";
import { useParams } from "@tanstack/react-router";
import { NotebookHeader, NotebookWorkspaceContainer } from "@/features/notebooks";
import { NotebookWorkspaceSkeleton } from "./notebook-page-skeleton";

export function NotebookPage({ notebookId: propNotebookId }: { notebookId?: string } = {}) {
  const params = useParams({ strict: false });
  const notebookId = propNotebookId ?? params.notebookId ?? "";
  return (
    <div className="flex h-dvh flex-col">
      <NotebookHeader id={notebookId} />
      <main className="flex-1 mx-0 sm:mx-2 lg:mx-4 my-0 sm:my-2 scrollbar-none overflow-hidden">
        <Suspense fallback={<NotebookWorkspaceSkeleton />}>
          <NotebookWorkspaceContainer
            notebookId={notebookId}
            layoutFallback={<NotebookWorkspaceSkeleton />}
          />
        </Suspense>
      </main>
    </div>
  );
}
