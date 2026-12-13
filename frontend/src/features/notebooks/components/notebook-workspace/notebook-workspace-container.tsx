import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { NotebookModelProvider } from "../../context/notebook-model-context";
import { useNotebookPanels } from "../../hooks/use-notebook-panels";
import { useScopedSelectAll } from "../../hooks/use-scoped-select-all";
import { useSourcesPanel } from "../../hooks/use-sources-panel";
import { useStudioDialogs } from "../../hooks/use-studio-dialogs";
import { ChatSessionProvider } from "@/features/notebook-chat";
import { loadGenerateBriefDialog } from "@/features/study-material-generation";

const REVIEW_STUDIO_SIZE = "1000px";

const GenerateBriefDialog = lazy(loadGenerateBriefDialog);
const DesktopLayout = lazy(() =>
  import("./desktop-layout").then((m) => ({ default: m.DesktopLayout })),
);
const MobileNotebookLayout = lazy(() =>
  import("./mobile-notebook-layout").then((m) => ({ default: m.MobileNotebookLayout })),
);

export interface NotebookWorkspaceContainerProps {
  notebookId: string;
  layoutFallback?: ReactNode;
}

export function NotebookWorkspaceContainer({
  notebookId,
  layoutFallback = null,
}: NotebookWorkspaceContainerProps) {
  return (
    <NotebookModelProvider notebookId={notebookId}>
      <NotebookWorkspaceInner notebookId={notebookId} layoutFallback={layoutFallback} />
    </NotebookModelProvider>
  );
}

function NotebookWorkspaceInner({
  notebookId,
  layoutFallback,
}: {
  notebookId: string;
  layoutFallback: ReactNode;
}) {
  const isMobile = useMediaQuery("(max-width: 1023px)");
  const {
    sourcesRef,
    chatRef,
    studioRef,
    sourcesCollapsed,
    studioCollapsed,
    syncSources,
    syncStudio,
  } = useNotebookPanels();
  const dialogs = useStudioDialogs();
  const sources = useSourcesPanel();
  useScopedSelectAll();

  useEffect(() => {
    if (!dialogs.selectedStudyMaterialId) return;

    const frame = requestAnimationFrame(() => {
      sourcesRef.current?.collapse();
      studioRef.current?.resize(REVIEW_STUDIO_SIZE);
    });

    return () => cancelAnimationFrame(frame);
  }, [dialogs.selectedStudyMaterialId, sourcesRef, studioRef]);

  return (
    <ChatSessionProvider
      key={notebookId}
      notebookId={notebookId}
      selectedSourceId={sources.selectedSourceId}
    >
      <>
        {isMobile ? (
          <Suspense fallback={layoutFallback}>
            <MobileNotebookLayout
              notebookId={notebookId}
              dialogs={dialogs}
              selectedSourceId={sources.selectedSourceId}
              citationTarget={sources.citationTarget}
              onSelectSource={sources.setSelectedSourceId}
            />
          </Suspense>
        ) : (
          <Suspense fallback={layoutFallback}>
            <DesktopLayout
              notebookId={notebookId}
              sourcesRef={sourcesRef}
              chatRef={chatRef}
              studioRef={studioRef}
              sourcesCollapsed={sourcesCollapsed}
              studioCollapsed={studioCollapsed}
              onSyncSources={syncSources}
              onSyncStudio={syncStudio}
              dialogs={dialogs}
              selectedSourceId={sources.selectedSourceId}
              citationTarget={sources.citationTarget}
              onSelectSource={sources.setSelectedSourceId}
            />
          </Suspense>
        )}
        {dialogs.dialogOpen && (
          <Suspense fallback={null}>
            <GenerateBriefDialog
              notebookId={notebookId}
              kind={dialogs.generateKind}
              open={dialogs.dialogOpen}
              onOpenChange={dialogs.setDialogOpen}
              onComplete={dialogs.handleGenerateComplete}
            />
          </Suspense>
        )}
      </>
    </ChatSessionProvider>
  );
}
