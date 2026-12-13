import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Tabs, TabsContent } from "@/shared/components/ui/tabs";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { ChatPanel } from "@/features/notebook-chat";
import {
  loadSourceContentViewer,
  SourceReaderSkeleton,
  type SourceCitationTarget,
} from "@/features/sources";
import type { UseStudioDialogsReturn } from "../../hooks/use-studio-dialogs";
import { MobileTabsHeader } from "./mobile-tabs-header";

const SourceContentViewer = lazy(loadSourceContentViewer);
const SourcesPanel = lazy(() =>
  import("@/features/sources/components/sources-panel").then((m) => ({ default: m.SourcesPanel })),
);
const MobileStudioView = lazy(() =>
  import("../studio/mobile-studio-view").then((m) => ({ default: m.MobileStudioView })),
);
const RightPane = lazy(() =>
  import("../studio/right-pane").then((m) => ({ default: m.RightPane })),
);

export interface MobileNotebookLayoutProps {
  notebookId: string;
  dialogs: UseStudioDialogsReturn;
  selectedSourceId: string | null;
  citationTarget?: SourceCitationTarget | null;
  onSelectSource: (id: string | null) => void;
}

export function MobileNotebookLayout({
  notebookId,
  dialogs,
  selectedSourceId,
  citationTarget,
  onSelectSource,
}: MobileNotebookLayoutProps) {
  const { t } = useTranslation("notebooks");
  const [activeTab, setActiveTab, visitedTabs] = useMobileChatNavigation();
  const [suspendedMaterialId, setSuspendedMaterialId] = useState<string | null>(null);

  useEffect(() => {
    const handleHandoff = (event: Event) => {
      const detail = (event as CustomEvent<{ materialId?: string; suspended?: boolean }>).detail;
      if (detail?.suspended && detail.materialId) {
        setSuspendedMaterialId(detail.materialId);
      } else if (detail?.suspended === false) {
        setSuspendedMaterialId(null);
      }
    };
    window.addEventListener("study-material-chat-handoff", handleHandoff);
    return () => window.removeEventListener("study-material-chat-handoff", handleHandoff);
  }, []);

  const isMaterialReviewSuspended = Boolean(
    dialogs.selectedStudyMaterialId &&
      suspendedMaterialId === dialogs.selectedStudyMaterialId,
  );

  useMobileOverlayScrollLock(
    Boolean(selectedSourceId || (dialogs.selectedStudyMaterialId && !isMaterialReviewSuspended)),
  );

  return (
    <div className="lg:hidden h-full flex flex-col">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full gap-0">
        <MobileTabsHeader notebookId={notebookId} />
        {isMaterialReviewSuspended && dialogs.selectedStudyMaterialId && (
          <div className="shrink-0 px-3 pb-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-center gap-1.5 cursor-pointer active:scale-97 transition-transform touch-manipulation"
              onClick={() => window.dispatchEvent(new CustomEvent("restore-study-material"))}
            >
              <ArrowLeft className="size-3.5" />
              {t("panels.backToMaterial")}
            </Button>
          </div>
        )}

        <TabsContent
          value="sources"
          keepMounted={visitedTabs.has("sources")}
          className="flex-1 mt-0 min-h-0 data-[hidden]:hidden"
        >
          {visitedTabs.has("sources") && (
            <Suspense fallback={null}>
              <SourcesPanel notebookId={notebookId} onSelectSource={onSelectSource} />
            </Suspense>
          )}
        </TabsContent>

        <TabsContent
          value="chat"
          keepMounted={visitedTabs.has("chat")}
          className="flex-1 mt-0 min-h-0 data-[hidden]:hidden"
        >
          {visitedTabs.has("chat") && (
            <ChatPanel notebookId={notebookId} selectedSourceId={selectedSourceId} />
          )}
        </TabsContent>

        <TabsContent
          value="studio"
          keepMounted={visitedTabs.has("studio")}
          className="flex-1 mt-0 min-h-0 data-[hidden]:hidden"
        >
          {visitedTabs.has("studio") && (
            <Suspense fallback={null}>
              <MobileStudioView
                notebookId={notebookId}
                onGenerate={dialogs.handleGenerate}
                onSelectMaterial={dialogs.setSelectedStudyMaterialId}
              />
            </Suspense>
          )}
        </TabsContent>
      </Tabs>

      {selectedSourceId && (
        <Suspense fallback={<SourceReaderSkeleton forceFullscreen onClose={() => onSelectSource(null)} />}>
          <SourceContentViewer
            sourceId={selectedSourceId}
            citationTarget={citationTarget}
            onClose={() => onSelectSource(null)}
            forceFullscreen
          />
        </Suspense>
      )}
      {dialogs.selectedStudyMaterialId && (
        <Suspense fallback={null}>
          <RightPane
            notebookId={notebookId}
            mode={{
              kind: "viewer",
              materialId: dialogs.selectedStudyMaterialId,
            }}
            onModeChange={(mode) => {
              if (mode.kind === "select") {
                dialogs.setSelectedStudyMaterialId(null);
              }
            }}
            forceFullscreen
          />
        </Suspense>
      )}
    </div>
  );
}

function useMobileChatNavigation() {
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (tabParam === "sources" || tabParam === "studio" || tabParam === "chat") {
        return tabParam;
      }
    }
    return "chat";
  });
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<string>>(() => new Set([activeTab]));
  const [pendingChatPrompt, setPendingChatPrompt] = useState<{
    prompt: string;
    autoSend?: boolean;
    focusChat?: boolean;
    concept?: string;
    chatNavigationRetry?: boolean;
  } | null>(null);

  const selectTab = useCallback((nextTab: string) => {
    setActiveTab(nextTab);
    setVisitedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
  }, []);

  useEffect(() => {
    const handleChatNavigation = (event: Event) => {
      if (!window.matchMedia("(max-width: 1023px)").matches) return;
      const detail = (event as CustomEvent<typeof pendingChatPrompt>).detail;
      if (!detail?.focusChat || detail.chatNavigationRetry) return;
      setPendingChatPrompt(detail);
      selectTab("chat");
    };
    window.addEventListener("send-chat-prompt", handleChatNavigation);
    return () => window.removeEventListener("send-chat-prompt", handleChatNavigation);
  }, [selectTab]);

  useEffect(() => {
    if (activeTab !== "chat" || !pendingChatPrompt) return;
    const detail = pendingChatPrompt;
    // eslint-disable-next-line react/set-state-in-effect -- event bridge after mount
    setPendingChatPrompt(null);
    window.dispatchEvent(
      new CustomEvent("send-chat-prompt", { detail: { ...detail, chatNavigationRetry: true } }),
    );
  }, [activeTab, pendingChatPrompt]);

  return [activeTab, selectTab, visitedTabs] as const;
}

function useMobileOverlayScrollLock(hasOverlay: boolean) {
  useEffect(() => {
    if (!hasOverlay || !window.matchMedia("(max-width: 1023px)").matches) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [hasOverlay]);
}
