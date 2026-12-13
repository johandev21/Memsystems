import { Activity, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { GroupImperativeHandle, PanelImperativeHandle } from "react-resizable-panels";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/shared/components/ui/resizable";
import { ScrollArea } from "@/shared/components/ui/scroll-area";
import { cn } from "@/shared/utils/cn";
import { ChatPanel, ChatPanelHeader } from "@/features/notebook-chat";
import { SourceReaderSkeleton } from "@/features/sources/components/skeletons/source-reader-skeleton";
import type { SourceCitationTarget } from "@/features/sources/types/source.types";
import { StudioPanelHeader } from "./studio-panel-header";
import type { UseStudioDialogsReturn } from "../../hooks/use-studio-dialogs";

const SourceContentViewer = lazy(() =>
  import("@/features/sources/components/source-content-viewer").then((m) => ({
    default: m.SourceContentViewer,
  })),
);
const SourcesPanel = lazy(() =>
  import("@/features/sources/components/sources-panel").then((m) => ({
    default: m.SourcesPanel,
  })),
);
const StudyMaterialsPanel = lazy(() =>
  import("@/features/study-material-tree").then((m) => ({
    default: m.StudyMaterialsPanel,
  })),
);
const StudioResources = lazy(() =>
  import("../shared/studio-resources").then((m) => ({
    default: m.StudioResources,
  })),
);
const RightPane = lazy(() =>
  import("../studio/right-pane").then((m) => ({
    default: m.RightPane,
  })),
);

const COLLAPSED_PANEL_SIZE = "48px";
const SIDE_PANEL_MIN_SIZE = "220px";
const CHAT_PANEL_MIN_SIZE = 480;
const CHAT_PANEL_MAX_MIN_SIZE = 900;
const CHAT_PANEL_MIN_WIDTH_RATIO = 0.35;
const REVIEW_STUDIO_MIN_SIZE = "360px";
export const REVIEW_STUDIO_SIZE = "1000px";
const DEFAULT_WORKSPACE_LAYOUT = {
  sources: 20,
  chat: 60,
  studio: 20,
};

export interface DesktopLayoutProps {
  notebookId: string;
  sourcesRef: RefObject<PanelImperativeHandle | null>;
  chatRef: RefObject<PanelImperativeHandle | null>;
  studioRef: RefObject<PanelImperativeHandle | null>;
  sourcesCollapsed: boolean;
  studioCollapsed: boolean;
  onSyncSources: () => void;
  onSyncStudio: () => void;
  dialogs: UseStudioDialogsReturn;
  selectedSourceId: string | null;
  citationTarget?: SourceCitationTarget | null;
  onSelectSource: (id: string | null) => void;
}

export function DesktopLayout({
  notebookId,
  sourcesRef,
  chatRef,
  studioRef,
  sourcesCollapsed,
  studioCollapsed,
  onSyncSources,
  onSyncStudio,
  dialogs,
  selectedSourceId,
  citationTarget,
  onSelectSource,
}: DesktopLayoutProps) {
  const [isReviewSuspended, setIsReviewSuspended] = useState(false);
  const [prevMaterialId, setPrevMaterialId] = useState(dialogs.selectedStudyMaterialId);
  if (prevMaterialId !== dialogs.selectedStudyMaterialId) {
    setPrevMaterialId(dialogs.selectedStudyMaterialId);
    setIsReviewSuspended(false);
  }
  const [prevSourceId, setPrevSourceId] = useState(selectedSourceId);
  if (prevSourceId !== selectedSourceId) {
    setPrevSourceId(selectedSourceId);
    if (selectedSourceId && dialogs.selectedStudyMaterialId && !isReviewSuspended) {
      setIsReviewSuspended(true);
    }
  }
  const isReviewLayoutActive = Boolean(dialogs.selectedStudyMaterialId) && !isReviewSuspended;
  const panelGroupRef = useRef<HTMLDivElement>(null);
  const panelGroupApiRef = useRef<GroupImperativeHandle>(null);
  const isExpandingForSourceRef = useRef(false);
  const responsiveChatMinSize = useResponsiveChatMinimum(panelGroupRef);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isStudyMaterialsExpanded, setIsStudyMaterialsExpanded] = useState(false);
  const [studioSearchOpen, setStudioSearchOpen] = useState(false);
  const [studioSearchQuery, setStudioSearchQuery] = useState("");
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleStudyMaterialsExpand = useCallback(() => {
    setIsStudyMaterialsExpanded((prev) => !prev);
  }, []);

  const toggleStudioSearch = useCallback(() => {
    setStudioSearchOpen((prev) => {
      if (prev) {
        setStudioSearchQuery("");
      }
      return !prev;
    });
  }, []);

  const startTransition = useCallback(() => {
    setIsTransitioning(true);
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      setIsTransitioning(false);
    }, 250);
  }, []);

  const exitStudyMaterialReview = useCallback(() => {
    startTransition();
    setIsReviewSuspended(false);
    dialogs.setSelectedStudyMaterialId(null);
    sourcesRef.current?.expand();
    requestAnimationFrame(() => {
      panelGroupApiRef.current?.setLayout(DEFAULT_WORKSPACE_LAYOUT);
    });
  }, [dialogs, sourcesRef, startTransition]);

  const suspendStudyMaterialReview = useCallback(() => {
    startTransition();
    setIsReviewSuspended(true);
    requestAnimationFrame(() => {
      studioRef.current?.collapse();
      sourcesRef.current?.expand();
    });
  }, [sourcesRef, startTransition, studioRef]);

  const resumeStudyMaterialReview = useCallback(() => {
    startTransition();
    setIsReviewSuspended(false);
    sourcesRef.current?.collapse();
    requestAnimationFrame(() => {
      studioRef.current?.resize(REVIEW_STUDIO_SIZE);
    });
  }, [sourcesRef, startTransition, studioRef]);

  useEffect(() => {
    if (!selectedSourceId) return;
    const sourcesPanel = sourcesRef.current;
    if (!sourcesPanel?.isCollapsed()) return;

    isExpandingForSourceRef.current = true;
    const frame = requestAnimationFrame(() => {
      if (dialogs.selectedStudyMaterialId) {
        studioRef.current?.collapse();
        onSyncStudio();
      }
      sourcesRef.current?.expand();
      if (!sourcesRef.current?.isCollapsed()) {
        isExpandingForSourceRef.current = false;
      }
      onSyncSources();
    });

    return () => cancelAnimationFrame(frame);
  }, [
    selectedSourceId,
    dialogs.selectedStudyMaterialId,
    sourcesRef,
    studioRef,
    onSyncSources,
    onSyncStudio,
  ]);

  const toggleSourcesCollapse = useCallback(() => {
    if (isReviewLayoutActive) {
      suspendStudyMaterialReview();
      return;
    }

    startTransition();
    const panel = sourcesRef.current;
    if (panel?.isCollapsed()) {
      panel.expand();
    } else {
      panel?.collapse();
    }
  }, [isReviewLayoutActive, suspendStudyMaterialReview, startTransition, sourcesRef]);

  const toggleStudioCollapse = useCallback(() => {
    if (isReviewSuspended && dialogs.selectedStudyMaterialId) {
      resumeStudyMaterialReview();
      return;
    }

    startTransition();
    const panel = studioRef.current;
    if (panel?.isCollapsed()) {
      panel.expand();
    } else {
      panel?.collapse();
    }
  }, [
    isReviewSuspended,
    dialogs.selectedStudyMaterialId,
    resumeStudyMaterialReview,
    startTransition,
    studioRef,
  ]);

  const handleSyncSources = () => {
    const isCollapsed = sourcesRef.current?.isCollapsed() ?? false;
    if (!isCollapsed) {
      isExpandingForSourceRef.current = false;
    }
    onSyncSources();
    if (isCollapsed && selectedSourceId && !isExpandingForSourceRef.current) {
      onSelectSource(null);
    }
  };

  const handleSyncStudio = () => {
    onSyncStudio();
    if (studioRef.current?.isCollapsed() && dialogs.selectedStudyMaterialId && !isReviewSuspended) {
      setIsReviewSuspended(true);
    }
  };

  return (
    <div className="hidden lg:block h-full scrollbar-none">
      <ResizablePanelGroup
        id="notebook-workspace"
        orientation="horizontal"
        elementRef={panelGroupRef}
        groupRef={panelGroupApiRef}
        defaultLayout={DEFAULT_WORKSPACE_LAYOUT}
        className="max-w-full h-full"
      >
        <ResizablePanel
          id="sources"
          collapsible
          collapsedSize={COLLAPSED_PANEL_SIZE}
          minSize={SIDE_PANEL_MIN_SIZE}
          groupResizeBehavior="preserve-relative-size"
          panelRef={sourcesRef}
          onResize={handleSyncSources}
          className={cn(
            "overflow-hidden shadow-sm dark:shadow-none rounded-panel border border-border/80 bg-card",
            isTransitioning && "transition-all duration-200 ease-out",
          )}
        >
          <SourcesPanelBody
            notebookId={notebookId}
            selectedSourceId={selectedSourceId}
            citationTarget={citationTarget}
            sourcesCollapsed={sourcesCollapsed}
            onSelectSource={onSelectSource}
            onToggleCollapse={toggleSourcesCollapse}
          />
        </ResizablePanel>
        <WorkspaceResizeHandle disabled={isReviewLayoutActive} />
        <ResizablePanel
          id="chat"
          minSize={isReviewLayoutActive ? `${CHAT_PANEL_MIN_SIZE}px` : responsiveChatMinSize}
          groupResizeBehavior="preserve-relative-size"
          panelRef={chatRef}
          className={cn(
            "overflow-hidden shadow-sm dark:shadow-none rounded-panel border border-border/80 bg-card",
            isTransitioning && "transition-all duration-200 ease-out",
          )}
        >
          <div className="flex flex-col h-full min-w-0 overflow-hidden bg-panel-bg">
            <ChatPanelHeader notebookId={notebookId} />
            <div className="flex-1 flex flex-col min-h-0">
              <ChatPanel key={notebookId} notebookId={notebookId} selectedSourceId={selectedSourceId} />
            </div>
          </div>
        </ResizablePanel>
        <WorkspaceResizeHandle disabled={isReviewLayoutActive} />
        <ResizablePanel
          id="studio"
          collapsible
          collapsedSize={COLLAPSED_PANEL_SIZE}
          minSize={isReviewLayoutActive ? REVIEW_STUDIO_MIN_SIZE : SIDE_PANEL_MIN_SIZE}
          maxSize={isReviewLayoutActive ? REVIEW_STUDIO_SIZE : undefined}
          groupResizeBehavior={
            isReviewLayoutActive ? "preserve-pixel-size" : "preserve-relative-size"
          }
          disabled={isReviewLayoutActive}
          panelRef={studioRef}
          onResize={handleSyncStudio}
          className={cn(
            "overflow-hidden shadow-sm dark:shadow-none rounded-panel border border-border/80 bg-card",
            isTransitioning && "transition-all duration-200 ease-out",
          )}
        >
          <StudioPanelBody
            notebookId={notebookId}
            dialogs={dialogs}
            studioCollapsed={studioCollapsed}
            isReviewSuspended={isReviewSuspended}
            isStudyMaterialsExpanded={isStudyMaterialsExpanded}
            studioSearchOpen={studioSearchOpen}
            studioSearchQuery={studioSearchQuery}
            onToggleCollapse={toggleStudioCollapse}
            onToggleExpand={toggleStudyMaterialsExpand}
            onToggleSearch={toggleStudioSearch}
            onSearchQueryChange={setStudioSearchQuery}
            onExitReview={exitStudyMaterialReview}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

interface SourcesPanelBodyProps {
  notebookId: string;
  selectedSourceId: string | null;
  citationTarget?: SourceCitationTarget | null;
  sourcesCollapsed: boolean;
  onSelectSource: (id: string | null) => void;
  onToggleCollapse: () => void;
}

function SourcesPanelBody({
  notebookId,
  selectedSourceId,
  citationTarget,
  sourcesCollapsed,
  onSelectSource,
  onToggleCollapse,
}: SourcesPanelBodyProps) {
  return (
    <div className="flex flex-col h-full min-w-0 overflow-hidden bg-panel-bg">
      {selectedSourceId && !sourcesCollapsed ? (
        <Suspense fallback={<SourceReaderSkeleton onClose={() => onSelectSource(null)} />}>
          <SourceContentViewer
            sourceId={selectedSourceId}
            citationTarget={citationTarget}
            onClose={() => onSelectSource(null)}
          />
        </Suspense>
      ) : (
        <Suspense fallback={null}>
          <SourcesPanel
            notebookId={notebookId}
            collapsed={sourcesCollapsed}
            onSelectSource={onSelectSource}
            onToggleCollapse={onToggleCollapse}
          />
        </Suspense>
      )}
    </div>
  );
}

interface StudioPanelBodyProps {
  notebookId: string;
  dialogs: UseStudioDialogsReturn;
  studioCollapsed: boolean;
  isReviewSuspended: boolean;
  isStudyMaterialsExpanded: boolean;
  studioSearchOpen: boolean;
  studioSearchQuery: string;
  onToggleCollapse: () => void;
  onToggleExpand: () => void;
  onToggleSearch: () => void;
  onSearchQueryChange: (query: string) => void;
  onExitReview: () => void;
}

function StudioPanelBody({
  notebookId,
  dialogs,
  studioCollapsed,
  isReviewSuspended,
  isStudyMaterialsExpanded,
  studioSearchOpen,
  studioSearchQuery,
  onToggleCollapse,
  onToggleExpand,
  onToggleSearch,
  onSearchQueryChange,
  onExitReview,
}: StudioPanelBodyProps) {
  const showStudioBrowser = !dialogs.selectedStudyMaterialId || isReviewSuspended;
  return (
    <div className="flex flex-col h-full min-w-0 overflow-hidden bg-panel-bg">
      {dialogs.selectedStudyMaterialId && (
        <Activity mode={isReviewSuspended ? "hidden" : "visible"}>
          <Suspense fallback={null}>
            <RightPane
              notebookId={notebookId}
              mode={{
                kind: "viewer",
                materialId: dialogs.selectedStudyMaterialId,
              }}
              onModeChange={(mode) => {
                if (mode.kind === "select") {
                  onExitReview();
                }
              }}
            />
          </Suspense>
        </Activity>
      )}
      {showStudioBrowser && (
        studioCollapsed ? (
          <>
            <StudioPanelHeader collapsed={true} onToggleCollapse={onToggleCollapse} />
            <ScrollArea className="flex-1">
              <Suspense fallback={null}>
                <StudioResources
                  notebookId={notebookId}
                  collapsed={true}
                  onGenerate={dialogs.handleGenerate}
                />
              </Suspense>
            </ScrollArea>
          </>
        ) : isStudyMaterialsExpanded ? (
          <div className="flex flex-col h-full min-h-0 min-w-0">
            <Suspense fallback={null}>
              <StudyMaterialsPanel
                notebookId={notebookId}
                onSelectMaterial={dialogs.setSelectedStudyMaterialId}
                isExpanded={true}
                onToggleExpand={onToggleExpand}
                isSearchOpen={studioSearchOpen}
                onToggleSearch={onToggleSearch}
                searchQuery={studioSearchQuery}
                onSearchQueryChange={onSearchQueryChange}
              />
            </Suspense>
          </div>
        ) : (
          <>
            <StudioPanelHeader collapsed={false} onToggleCollapse={onToggleCollapse} />
            <ScrollArea className="flex-1">
              <Suspense fallback={null}>
                <StudioResources
                  notebookId={notebookId}
                  collapsed={false}
                  onGenerate={dialogs.handleGenerate}
                />
              </Suspense>
            </ScrollArea>
            <div className="p-1.5 pt-0">
              <Suspense fallback={null}>
                <StudyMaterialsPanel
                  notebookId={notebookId}
                  onSelectMaterial={dialogs.setSelectedStudyMaterialId}
                  isExpanded={false}
                  onToggleExpand={onToggleExpand}
                  isSearchOpen={studioSearchOpen}
                  onToggleSearch={onToggleSearch}
                  searchQuery={studioSearchQuery}
                  onSearchQueryChange={onSearchQueryChange}
                />
              </Suspense>
            </div>
          </>
        )
      )}
    </div>
  );
}

function useResponsiveChatMinimum(panelGroupRef: RefObject<HTMLDivElement | null>) {
  const [panelGroupWidth, setPanelGroupWidth] = useState(0);

  useEffect(() => {
    const panelGroup = panelGroupRef.current;
    if (!panelGroup) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setPanelGroupWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(panelGroup);
    return () => observer.disconnect();
  }, [panelGroupRef]);

  return `${Math.min(
    CHAT_PANEL_MAX_MIN_SIZE,
    Math.max(CHAT_PANEL_MIN_SIZE, Math.round(panelGroupWidth * CHAT_PANEL_MIN_WIDTH_RATIO)),
  )}px`;
}

function WorkspaceResizeHandle({ disabled }: { disabled: boolean }) {
  return (
    <ResizableHandle
      disabled={disabled}
      withHandle
      className="w-2.5 bg-transparent hover:bg-border/20 active:bg-border/40 transition-colors my-12 rounded-xl"
    />
  );
}
