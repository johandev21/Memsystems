import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/features/ai/components/conversation";
import { GatewayKeyPrompt } from "@/features/ai/components/gateway-key-prompt";
import { MessageScrollerItem } from "@/features/ai/components/message-scroller";
import { isConnectionUsable } from "@/features/ai/hooks/use-connection-status";
import { CLEAR_NOTEBOOK_CHAT_EVENT } from "@/features/notebooks/hooks/use-notebook-settings-actions";
import { NotebookBanner } from "@/features/notebooks/components/shared/notebook-banner";
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  lazy,
  memo,
  Suspense,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useChatPanel } from "../hooks/use-chat-panel";
import { ChatSessionContext } from "../context/chat-session-context";
import { CHAT_ENTRANCE_CLASS } from "../utils/chat-entrance";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { ChatConversationSkeleton } from "./chat-conversation-skeleton";
import { ChatEmptyState } from "./chat-empty-state";
import { Composer } from "./composer";

const ChatMessageList = lazy(() =>
  import("./chat-message-list").then((m) => ({ default: m.ChatMessageList })),
);

const ClearHistoryDialog = lazy(() =>
  import("./clear-history-dialog").then((m) => ({ default: m.ClearHistoryDialog })),
);

export const ChatPanel = memo(function ChatPanel({ notebookId, selectedSourceId }: { notebookId: string; selectedSourceId?: string | null }) {
  const sharedSession = useContext(ChatSessionContext);
  if (sharedSession) {
    return (
      <ChatPanelContent
        notebookId={notebookId}
        session={sharedSession.session}
        registerPanel={sharedSession.registerPanel}
      />
    );
  }
  return <StandaloneChatPanel notebookId={notebookId} selectedSourceId={selectedSourceId} />;
});

function StandaloneChatPanel({ notebookId, selectedSourceId }: { notebookId: string; selectedSourceId?: string | null }) {
  const sourceIds = useMemo(() => selectedSourceId ? [selectedSourceId] : undefined, [selectedSourceId]);
  const panelRef = useRef<HTMLDivElement>(null);
  const session = useChatPanel(notebookId, panelRef, sourceIds);
  return <ChatPanelContent notebookId={notebookId} session={session} panelRef={panelRef} />;
}

function ChatPanelContent({
  notebookId,
  session,
  panelRef: suppliedPanelRef,
  registerPanel,
}: {
  notebookId: string;
  session: ReturnType<typeof useChatPanel>;
  panelRef?: React.RefObject<HTMLDivElement | null>;
  registerPanel?: (element: HTMLElement | null) => (() => void) | undefined;
}) {
  const { t } = useTranslation("chat");
  const localPanelRef = useRef<HTMLDivElement>(null);
  const panelRef = suppliedPanelRef ?? localPanelRef;
  const composerWrapperRef = useRef<HTMLDivElement>(null);
  const conversationWrapperRef = useRef<HTMLDivElement>(null);
  const {
    notebook,
    connection,
    modelOptions,
    capabilitiesVerified,
    selectedModel,
    handleModelChange,
    messages,
    selectedMessages,
    allBranchMessages,
    citedSourcesMap,
    status,
    isLoading,
    isBranchSelectionPending,
    isHistoryPending,
    error,
    messageCount,
    anchorMessageId,
    clearAnchor,
    input,
    setInput,
    isClearDialogOpen,
    setIsClearDialogOpen,
    clearHistoryMutation,
    handleSubmit,
    handleEdit,
    handleCopy,
    handleRegenerate,
    handleSelectBranch,
    composerTextareaRef,
    stop,
    chatAnnouncement,
  } = session;

  const handleContinue = useCallback(() => {
    handleSubmit(t("actions.continuePrompt"));
  }, [handleSubmit, t]);

  const responseAnnouncement = useResponseAnnouncement(status);

  useComposerHeight(conversationWrapperRef, composerWrapperRef);

  useEffect(() => registerPanel?.(panelRef.current), [panelRef, registerPanel]);

  const handleScrollToBottom = useCallback(() => {
    clearAnchor();
  }, [clearAnchor]);

  useClearChatEventListener({
    notebookId,
    messageCount,
    isLoading,
    panelRef,
    onOpenClearDialog: setIsClearDialogOpen,
  });

  const selectedModelSupportsReasoning = modelOptions.some(
    (m) => m.id === selectedModel && m.capabilities?.reasoning === true,
  );
  const lastMessage = messages.at(-1);
  const hasAssistantPlaceholder =
    lastMessage?.role === "assistant" && (lastMessage.parts?.length ?? 0) > 0;
  const showPendingIndicator = status === "submitted" && !hasAssistantPlaceholder;
  const pendingLabel = selectedModelSupportsReasoning
    ? t("pending.thinking")
    : t("pending.waiting");

  const notebookTitle = notebook?.title ?? t("panel.notebookFallback");
  const isUntitled = notebookTitle.toLowerCase() === "untitled";
  const showBannerAsUntitled = isUntitled && messageCount === 0;
  const hasMessages = messageCount > 0;
  const handleClearDialogChange = (open: boolean) => {
    if (!clearHistoryMutation.isPending) setIsClearDialogOpen(open);
  };
  const handleClearHistory = () => clearHistoryMutation.mutate();

  return (
    <div ref={panelRef} className="flex flex-1 h-full w-full flex-col min-h-0">
      <div aria-live="polite" className="sr-only">
        {chatAnnouncement}
      </div>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {responseAnnouncement}
      </div>
      <div
        ref={conversationWrapperRef}
        className="relative flex w-full min-h-0 flex-1 flex-col"
        style={{ "--composer-height": "96px" } as React.CSSProperties}
      >
        <Conversation
          key={notebookId}
          className="flex-1 min-h-0"
          defaultScrollPosition={
            typeof window !== "undefined" &&
            new URLSearchParams(window.location.search).get("scroll") === "end"
              ? "end"
              : "start"
          }
        >
          <ChatContent
            notebook={notebook}
            notebookTitle={notebookTitle}
            flags={{
              isUntitled,
              showBannerAsUntitled,
              hasMessages,
              isLoading: isLoading || isBranchSelectionPending,
              isHistoryPending,
              showPendingIndicator,
            }}
            messages={selectedMessages}
            allBranchMessages={allBranchMessages}
            citedSourcesMap={citedSourcesMap}
            pendingLabel={pendingLabel}
            anchorMessageId={anchorMessageId}
            error={error}
            onCopy={handleCopy}
            onRegenerate={handleRegenerate}
            onContinue={handleContinue}
            onEdit={handleEdit}
            onSelectBranch={handleSelectBranch}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-floating-control select-none px-2">
            <div className="relative mx-auto w-full max-w-4xl">
              <ConversationScrollButton
                onScrollToEnd={handleScrollToBottom}
                onClick={handleScrollToBottom}
                className="pointer-events-auto absolute right-1 sm:right-2 left-auto start-auto translate-x-0 data-[direction=end]:bottom-(--composer-offset)"
                style={
                  {
                    "--composer-offset": "calc(var(--composer-height, 96px) + 0.25rem)",
                  } as React.CSSProperties
                }
              />
            </div>
          </div>
        </Conversation>

        <ChatComposerArea
          composerWrapperRef={composerWrapperRef}
          connection={connection}
          isClearDialogOpen={isClearDialogOpen}
          onClearDialogChange={handleClearDialogChange}
          onClearHistory={handleClearHistory}
          isClearing={clearHistoryMutation.isPending}
          input={input}
          onInputChange={setInput}
          onSubmit={handleSubmit}
          isLoading={isLoading}
          isDisabled={isBranchSelectionPending}
          onStop={stop}
          models={modelOptions}
          capabilitiesVerified={capabilitiesVerified}
          selectedModel={selectedModel}
          onModelChange={handleModelChange}
          composerTextareaRef={composerTextareaRef}
        />
      </div>
    </div>
  );
}

interface ChatContentFlags {
  isUntitled: boolean;
  showBannerAsUntitled: boolean;
  hasMessages: boolean;
  isLoading: boolean;
  isHistoryPending: boolean;
  showPendingIndicator: boolean;
}

interface ChatContentProps {
  notebook: ReturnType<typeof useChatPanel>["notebook"];
  notebookTitle: string;
  flags: ChatContentFlags;
  messages: ReturnType<typeof useChatPanel>["messages"];
  allBranchMessages: ReturnType<typeof useChatPanel>["allBranchMessages"];
  citedSourcesMap: ReturnType<typeof useChatPanel>["citedSourcesMap"];
  pendingLabel: string;
  anchorMessageId: ReturnType<typeof useChatPanel>["anchorMessageId"];
  error: ReturnType<typeof useChatPanel>["error"];
  onCopy: ReturnType<typeof useChatPanel>["handleCopy"];
  onRegenerate: ReturnType<typeof useChatPanel>["handleRegenerate"];
  onContinue: () => void;
  onEdit: ReturnType<typeof useChatPanel>["handleEdit"];
  onSelectBranch: ReturnType<typeof useChatPanel>["handleSelectBranch"];
}

function ChatContent({
  notebook,
  notebookTitle,
  flags,
  messages,
  allBranchMessages,
  citedSourcesMap,
  pendingLabel,
  anchorMessageId,
  error,
  onCopy,
  onRegenerate,
  onContinue,
  onEdit,
  onSelectBranch,
}: ChatContentProps) {
  const { t } = useTranslation("chat");
  const {
    isUntitled,
    showBannerAsUntitled,
    hasMessages,
    isLoading,
    isHistoryPending,
    showPendingIndicator,
  } = flags;
  const showHistorySkeleton = isHistoryPending && !hasMessages;
  return (
    <ConversationContent
      role="log"
      aria-label={t("transcript.ariaLabel")}
      tabIndex={0}
      data-select-all-scope="chat"
      data-select-all-default="true"
      className="mx-auto w-full max-w-4xl pb-32 pb-(--composer-pad) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background"
      aria-busy={isLoading}
      style={
        { "--composer-pad": "calc(var(--composer-height, 96px) + 1rem)" } as React.CSSProperties
      }
    >
      {(notebook || showHistorySkeleton) && (
        <MessageScrollerItem messageId="notebook-banner">
          <div className={CHAT_ENTRANCE_CLASS}>
            {notebook ? (
              <>
                <NotebookBanner
                  notebookId={notebook.id}
                  title={notebook.title}
                  description={notebook.description}
                  icon={notebook.icon ?? undefined}
                  groundingMode={notebook.groundingMode}
                  bannerUrl={notebook.bannerUrl}
                  bannerVariants={notebook.bannerVariants}
                  bannerFocalPoint={notebook.bannerFocalPoint}
                  updatedAt={notebook.updatedAt}
                  isUntitled={showBannerAsUntitled}
                />
                {!hasMessages && !showHistorySkeleton && (
                  <ChatEmptyState
                    notebookTitle={notebookTitle}
                    description={notebook?.description ?? null}
                    isUntitled={isUntitled}
                  />
                )}
              </>
            ) : (
              <div className="@container/banner w-full mb-6 flex flex-col gap-3">
                <div className="aspect-2/1 @lg/banner:aspect-3/1 min-h-[140px] @lg/banner:min-h-0 w-full overflow-hidden rounded-2xl @lg/banner:rounded-4xl border border-border bg-muted">
                  <Skeleton className="size-full rounded-none" />
                </div>
                <Skeleton className="h-5 w-2/3" />
              </div>
            )}
          </div>
        </MessageScrollerItem>
      )}

      {showHistorySkeleton && (
        <MessageScrollerItem messageId="chat-history-skeleton">
          <div className={CHAT_ENTRANCE_CLASS}>
            <ChatConversationSkeleton withBanner={false} />
          </div>
        </MessageScrollerItem>
      )}

      {!notebook && !hasMessages && !showHistorySkeleton && (
        <MessageScrollerItem messageId="chat-empty-state">
          <div className={CHAT_ENTRANCE_CLASS}>
            <ChatEmptyState
              notebookTitle={notebookTitle}
              description={null}
              isUntitled={isUntitled}
            />
          </div>
        </MessageScrollerItem>
      )}

      {hasMessages && (
        <Suspense fallback={null}>
          <ChatMessageList
            messages={messages}
            allBranchMessages={allBranchMessages}
            citedSourcesMap={citedSourcesMap}
            showPendingIndicator={showPendingIndicator}
            pendingLabel={pendingLabel}
            anchorMessageId={anchorMessageId}
            error={error}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
            onContinue={onContinue}
            onEdit={onEdit}
            onSelectBranch={onSelectBranch}
            isLoading={isLoading}
          />
        </Suspense>
      )}
    </ConversationContent>
  );
}

interface ChatComposerAreaProps {
  composerWrapperRef: React.RefObject<HTMLDivElement | null>;
  connection: ReturnType<typeof useChatPanel>["connection"];
  isClearDialogOpen: boolean;
  onClearDialogChange: (open: boolean) => void;
  onClearHistory: () => void;
  isClearing: boolean;
  input: string;
  onInputChange: (val: string) => void;
  onSubmit: ReturnType<typeof useChatPanel>["handleSubmit"];
  isLoading: boolean;
  isDisabled: boolean;
  onStop: () => void;
  models: ReturnType<typeof useChatPanel>["modelOptions"];
  capabilitiesVerified: boolean;
  selectedModel: string;
  onModelChange: (model: string) => void;
  composerTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

function ChatComposerArea({
  composerWrapperRef,
  connection,
  isClearDialogOpen,
  onClearDialogChange,
  onClearHistory,
  isClearing,
  input,
  onInputChange,
  onSubmit,
  isLoading,
  isDisabled,
  onStop,
  models,
  capabilitiesVerified,
  selectedModel,
  onModelChange,
  composerTextareaRef,
}: ChatComposerAreaProps) {
  const { t } = useTranslation("chat");

  return (
    <div
      ref={composerWrapperRef}
      className="absolute inset-x-0 bottom-0 z-composer p-2 pb-safe select-none"
    >
      <div className="mx-auto w-full max-w-4xl">
        {connection && !connection.ok && connection.degraded && (
          <div
            role="status"
            className="mb-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-5 text-warning dark:text-warning"
          >
            {t("panel.gatewayBusy")}
          </div>
        )}
        {isClearDialogOpen && (
          <Suspense fallback={null}>
            <ClearHistoryDialog
              open={isClearDialogOpen}
              onOpenChange={onClearDialogChange}
              onConfirm={onClearHistory}
              isClearing={isClearing}
            />
          </Suspense>
        )}
        {isConnectionUsable(connection) ? (
          <Composer
            input={input}
            onInputChange={onInputChange}
            onSubmit={onSubmit}
            isLoading={isLoading}
            isDisabled={isDisabled}
            onStop={onStop}
            models={models}
            capabilitiesVerified={capabilitiesVerified}
            selectedModel={selectedModel}
            onModelChange={onModelChange}
            textareaRef={composerTextareaRef}
          />
        ) : (
          <GatewayKeyPrompt description={t("panel.gatewayKeyDescription")} />
        )}
      </div>
    </div>
  );
}

function useComposerHeight(
  conversationRef: React.RefObject<HTMLDivElement | null>,
  composerRef: React.RefObject<HTMLDivElement | null>,
) {
  useLayoutEffect(() => {
    const parent = conversationRef.current;
    const composer = composerRef.current;
    if (!parent || !composer) return;
    let rafId: number | null = null;
    const updateHeight = () => {
      const height = `${composer.offsetHeight}px`;
      parent.style.setProperty("--composer-height", height);
    };
    updateHeight();
    const observer = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateHeight);
    });
    observer.observe(composer);
    window.addEventListener("resize", updateHeight);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [conversationRef, composerRef]);
}

function useResponseAnnouncement(status: string): string | null {
  const { t } = useTranslation("chat");
  const [responseAnnouncement, setResponseAnnouncement] = useState<string | null>(null);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    if (prevStatus === status) return;
    prevStatusRef.current = status;

    const isGenerating = status === "submitted" || status === "streaming";
    const wasGenerating = prevStatus === "submitted" || prevStatus === "streaming";

    if (!wasGenerating && isGenerating) {
      setResponseAnnouncement(t("announcements.responding"));
    } else if (wasGenerating && status === "ready") {
      setResponseAnnouncement(t("announcements.responseComplete"));
      const timer = window.setTimeout(() => {
        setResponseAnnouncement(null);
      }, 4000);
      return () => window.clearTimeout(timer);
    }
  }, [status, t]);

  return responseAnnouncement;
}

function useClearChatEventListener({
  notebookId,
  messageCount,
  isLoading,
  panelRef,
  onOpenClearDialog,
}: {
  notebookId: string;
  messageCount: number;
  isLoading: boolean;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onOpenClearDialog: (open: boolean) => void;
}) {
  useEffect(() => {
    const handleClearRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ notebookId?: string }>).detail;
      if (
        detail?.notebookId === notebookId &&
        messageCount > 0 &&
        !isLoading &&
        (!panelRef.current || panelRef.current.getClientRects().length > 0)
      ) {
        onOpenClearDialog(true);
      }
    };
    window.addEventListener(CLEAR_NOTEBOOK_CHAT_EVENT, handleClearRequest);
    return () => window.removeEventListener(CLEAR_NOTEBOOK_CHAT_EVENT, handleClearRequest);
  }, [isLoading, messageCount, notebookId, panelRef, onOpenClearDialog]);
}
