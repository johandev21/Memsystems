import type { UIMessage } from "@ai-sdk/react";
import { ExternalLink, Loader2, RotateCcw, Settings2 } from "lucide-react";
import { memo, useCallback, useMemo, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { CitedSourceDTO } from "../api/chat";
import { MessageScrollerItem } from "@/features/ai";
import { AssistantMessage } from "./assistant-message";
import { UserMessage } from "./user-message";
import { type ChatTurn, groupMessagesIntoTurns } from "../types/chat-turn.types";
import { GATEWAY_TOP_UP_URL, classifyChatError } from "../utils/chat-error";
import { CHAT_ENTRANCE_CLASS, chatEntranceDelay } from "../utils/chat-entrance";

export interface ChatMessageListProps {
  messages: UIMessage[];
  citedSourcesMap: Map<string, CitedSourceDTO[]>;
  showPendingIndicator: boolean;
  pendingLabel?: string;
  anchorMessageId?: string | null;
  error?: Error | null;
  onCopy: (text: string) => void | boolean | Promise<void | boolean>;
  onRegenerate: (messageId?: string) => void;
  onContinue?: () => void;
  isLoading?: boolean;
  allBranchMessages?: UIMessage[];
  onEdit?: (message: UIMessage, text: string) => void;
  onSelectBranch?: (messageId: string) => void;
}

export function ChatMessageList({
  messages,
  citedSourcesMap,
  showPendingIndicator,
  pendingLabel,
  anchorMessageId,
  error,
  onCopy,
  onRegenerate,
  onContinue,
  isLoading = false,
  allBranchMessages = messages,
  onEdit,
  onSelectBranch,
}: ChatMessageListProps) {
  const { t } = useTranslation("chat");
  const turns = useMemo(() => groupMessagesIntoTurns(messages), [messages]);
  const branchLookup = useMemo(() => buildBranchLookup(allBranchMessages), [allBranchMessages]);
  const resolvedPendingLabel = pendingLabel ?? t("pending.waiting");

  return (
    <>
      {turns.map((turn, index) => {
        const siblings = getTurnSiblings(turn, branchLookup);
        return (
          <ChatTurnRow
            key={turn.id}
            turn={turn}
            index={index}
            isLast={index === turns.length - 1}
            anchorMessageId={anchorMessageId}
            siblings={siblings}
            citedSourcesMap={citedSourcesMap}
            isLoading={isLoading}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
            onContinue={onContinue}
            onEdit={onEdit}
            onSelectBranch={onSelectBranch}
          />
        );
      })}
      {showPendingIndicator && (
        <MessageScrollerItem messageId="thinking-indicator">
          <div
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{resolvedPendingLabel}</span>
          </div>
        </MessageScrollerItem>
      )}
      {error && (
        <MessageScrollerItem messageId="chat-error-banner">
          <ChatErrorCard message={error.message} onRegenerate={() => onRegenerate()} />
        </MessageScrollerItem>
      )}
    </>
  );
}

interface ChatTurnRowProps {
  turn: ChatTurn;
  index: number;
  isLast: boolean;
  anchorMessageId?: string | null;
  siblings: UIMessage[];
  citedSourcesMap: Map<string, CitedSourceDTO[]>;
  isLoading: boolean;
  onCopy: (text: string) => void | boolean | Promise<void | boolean>;
  onRegenerate: (messageId?: string) => void;
  onContinue?: () => void;
  onEdit?: (message: UIMessage, text: string) => void;
  onSelectBranch?: (messageId: string) => void;
}

const ChatTurnRow = memo(function ChatTurnRow({
  turn,
  index,
  isLast,
  anchorMessageId,
  siblings,
  citedSourcesMap,
  isLoading,
  onCopy,
  onRegenerate,
  onContinue,
  onEdit,
  onSelectBranch,
}: ChatTurnRowProps) {
  const activeAssistant = turn.type === "assistant" ? turn.versions.at(-1) : undefined;
  const activeAssistantId = activeAssistant?.id;
  const handleRegenerate = useCallback(
    () => onRegenerate(activeAssistantId),
    [onRegenerate, activeAssistantId],
  );

  const delay = chatEntranceDelay(index);
  const deferOffscreen = index >= 2 && !isLast;
  const animateStyle =
    delay > 0 ? ({ "--chat-delay": `${delay}ms` } as CSSProperties) : undefined;
  const wrapperClassName = deferOffscreen
    ? `${CHAT_ENTRANCE_CLASS} chat-turn-defer`
    : CHAT_ENTRANCE_CLASS;

  if (turn.type === "user") {
    return (
      <MessageScrollerItem
        key={turn.id}
        messageId={turn.id}
        scrollAnchor={Boolean(anchorMessageId && turn.id === anchorMessageId)}
      >
        <div className={wrapperClassName} style={animateStyle}>
          <UserMessage
            message={turn.message}
            siblingMessages={siblings}
            disabled={isLoading}
            onEdit={onEdit}
            onCopy={onCopy}
            onSelectBranch={onSelectBranch}
          />
        </div>
      </MessageScrollerItem>
    );
  }

  return (
    <MessageScrollerItem key={turn.id} messageId={turn.id}>
      <div className={wrapperClassName} style={animateStyle}>
        <AssistantMessage
          isLast={isLast}
          message={activeAssistant}
          versions={siblings.length > 0 ? siblings : turn.versions}
          citedSourcesMap={citedSourcesMap}
          onCopy={onCopy}
          onRegenerate={handleRegenerate}
          onSelectVersion={onSelectBranch}
          isInteractionDisabled={isLoading}
          showRegenerate={isLast}
          onContinue={onContinue}
          showContinue={isLast && !isLoading}
        />
      </div>
    </MessageScrollerItem>
  );
});

const EMPTY_SIBLINGS: UIMessage[] = [];

interface BranchLookup {
  parentIdByMessageId: Map<string, string | null>;
  siblingsByRoleAndParent: Map<string, UIMessage[]>;
}

function branchGroupKey(role: UIMessage["role"], parentId: string | null): string {
  return `${role}:${parentId ?? "__root__"}`;
}

function buildBranchLookup(messages: UIMessage[]): BranchLookup {
  const parentIdByMessageId = new Map<string, string | null>();
  const siblingsByRoleAndParent = new Map<string, UIMessage[]>();

  for (const message of messages) {
    const metadata = message.metadata as { parentId?: string | null } | undefined;
    const parentId = metadata?.parentId ?? null;
    if (!parentIdByMessageId.has(message.id)) {
      parentIdByMessageId.set(message.id, parentId);
    }

    const key = branchGroupKey(message.role, parentId);
    const group = siblingsByRoleAndParent.get(key);
    if (group) {
      group.push(message);
    } else {
      siblingsByRoleAndParent.set(key, [message]);
    }
  }

  for (const group of siblingsByRoleAndParent.values()) {
    if (group.length > 1) {
      group.sort((left, right) => {
        const leftIndex =
          (left.metadata as { siblingIndex?: number } | undefined)?.siblingIndex ?? 0;
        const rightIndex =
          (right.metadata as { siblingIndex?: number } | undefined)?.siblingIndex ?? 0;
        return leftIndex - rightIndex;
      });
    }
  }

  return { parentIdByMessageId, siblingsByRoleAndParent };
}

function getParentMessageId(message: UIMessage, lookup: BranchLookup): string | null {
  if (lookup.parentIdByMessageId.has(message.id)) {
    return lookup.parentIdByMessageId.get(message.id) ?? null;
  }
  const metadata = message.metadata as { parentId?: string | null } | undefined;
  return metadata?.parentId ?? null;
}

function getTurnSiblings(turn: ChatTurn, lookup: BranchLookup): UIMessage[] {
  if (turn.type === "user") {
    const parentId = getParentMessageId(turn.message, lookup);
    return (
      lookup.siblingsByRoleAndParent.get(branchGroupKey("user", parentId)) ?? EMPTY_SIBLINGS
    );
  }
  const activeAssistant = turn.versions.at(-1);
  const parentId = activeAssistant ? getParentMessageId(activeAssistant, lookup) : null;
  return (
    lookup.siblingsByRoleAndParent.get(branchGroupKey("assistant", parentId)) ?? EMPTY_SIBLINGS
  );
}

function ChatErrorCard({ message, onRegenerate }: { message?: string; onRegenerate: () => void }) {
  const { t } = useTranslation("chat");
  const classified = useMemo(() => classifyChatError(message), [message]);

  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
      <p className="font-semibold">{classified.title}</p>
      <p className="mt-1 leading-5 opacity-90">{classified.message}</p>
      {classified.showModelHint && (
        <p className="mt-1 leading-5 opacity-75">{t("errorCard.tip")}</p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRegenerate}
          className="flex items-center gap-1 rounded-lg bg-destructive px-2.5 py-1 font-medium text-destructive-foreground hover:bg-destructive/90 transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3" />
          {t("errorCard.retry")}
        </button>
        {classified.showTopUp && (
          <a
            href={GATEWAY_TOP_UP_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded-lg px-2 py-1 font-medium underline underline-offset-2 hover:opacity-80"
          >
            {t("errorCard.addCredits")}
            <ExternalLink className="size-3" />
          </a>
        )}
        {classified.showSettings && (
          <a
            href="/settings"
            className="flex items-center gap-1 rounded-lg px-2 py-1 font-medium underline underline-offset-2 hover:opacity-80"
          >
            <Settings2 className="size-3" />
            {t("errorCard.openSettings")}
          </a>
        )}
      </div>
    </div>
  );
}
