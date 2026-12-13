import type { UIMessage } from "@ai-sdk/react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Message,
  MessageContent,
  MessageResponse,
  type MessageResponseProps,
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/features/ai";
import type { CitedSourceDTO } from "../api/chat";
import { noEvidenceMetadataOf } from "../utils/no-evidence";
import { getReferenceKeyFromHref, prepareReferenceMessage } from "../utils/citation-markdown-links";
import { isMessageCancelled } from "../types/chat-turn.types";
import { CitationChipRow, CitationHoverCard, CitationPendingBadge } from "../citations/citation-hover-card";
import { NoEvidencePanel } from "./no-evidence-message";
import { AssistantActionToolbar } from "./assistant-action-toolbar";
import { cn } from "@/shared/utils/cn";

export { AssistantVersionControls } from "./assistant-version-controls";
export type { AssistantVersionControlsProps } from "./assistant-version-controls";
export { AssistantActionToolbar } from "./assistant-action-toolbar";
export type { AssistantActionToolbarProps } from "./assistant-action-toolbar";

export interface AssistantMessageProps {
  message?: UIMessage;
  versions?: UIMessage[];
  citedSources?: CitedSourceDTO[];
  citedSourcesMap?: Map<string, CitedSourceDTO[]>;
  onCopy: (text: string) => void | boolean | Promise<void | boolean>;
  onRegenerate: () => void;
  showRegenerate?: boolean;
  onContinue?: () => void;
  showContinue?: boolean;
  isLast?: boolean;
  onSelectVersion?: (messageId: string) => void;
  isInteractionDisabled?: boolean;
}

export const AssistantMessage = memo(function AssistantMessage({
  message,
  versions,
  citedSources,
  citedSourcesMap,
  onCopy,
  onRegenerate,
  showRegenerate = true,
  onContinue,
  showContinue = false,
  isLast,
  onSelectVersion,
  isInteractionDisabled = false,
}: AssistantMessageProps) {
  const { t } = useTranslation("chat");
  const [copied, setCopied] = useState(false);

  const {
    displayMessage,
    activeCitations,
    versionCount,
    effectiveVersionIndex,
    handlePreviousVersion,
    handleNextVersion,
  } = useAssistantVersions({
    message,
    versions,
    citedSources,
    citedSourcesMap,
    onSelectVersion,
  });

  const content = useAssistantMessageContent(displayMessage, activeCitations);
  const isCancelled = isMessageCancelled(displayMessage?.metadata);

  if (!displayMessage || (content.isEmpty && !isCancelled)) return <EmptyAssistantMessage />;

  const hasMultipleVersions = versionCount > 1;

  const handleCopy = async () => {
    const succeeded = await onCopy(content.fullPlainText);
    if (succeeded === false) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Message
      className={cn(
        !isLast && "[content-visibility:auto] [contain-intrinsic-size:auto_100px]",
      )}
      from="assistant"
    >
      <span className="sr-only">{t("sender.assistant")}</span>
      <MessageContent>
        {content.noEvidence ? (
          <NoEvidencePanel metadata={content.noEvidence} />
        ) : (
          <>
            <AssistantReasoning content={content} />
            <AssistantResponses messageId={displayMessage.id} content={content} />
            {!content.isStreaming && <CitationChipRow references={content.remainingReferences} />}
          </>
        )}
        {isCancelled && !content.isStreaming && (
          <p className="text-xs text-text-tertiary select-none">{t("status.stopped")}</p>
        )}
      </MessageContent>

      <AssistantActionToolbar
        totalVersions={versionCount}
        activeIndex={effectiveVersionIndex}
        hasMultipleVersions={hasMultipleVersions}
        onPreviousVersion={handlePreviousVersion}
        onNextVersion={handleNextVersion}
        versionsDisabled={isInteractionDisabled}
        onCopy={handleCopy}
        onRegenerate={onRegenerate}
        showRegenerate={showRegenerate}
        onContinue={onContinue}
        showContinue={Boolean(showContinue && isCancelled)}
        isStreaming={content.isStreaming || isInteractionDisabled}
        copied={copied}
      />
    </Message>
  );
});

interface UseAssistantVersionsParams {
  message?: UIMessage;
  versions?: UIMessage[];
  citedSources?: CitedSourceDTO[];
  citedSourcesMap?: Map<string, CitedSourceDTO[]>;
  onSelectVersion?: (messageId: string) => void;
}

function useAssistantVersions({
  message,
  versions,
  citedSources,
  citedSourcesMap,
  onSelectVersion,
}: UseAssistantVersionsParams) {
  const versionList = useMemo(() => {
    const availableVersions = versions && versions.length > 0 ? versions : [];
    if (!message) return availableVersions;

    const activeIndex = availableVersions.findIndex((version) => version.id === message.id);
    if (activeIndex < 0) return [...availableVersions, message];

    return availableVersions.map((version, index) =>
      index === activeIndex
        ? {
            ...version,
            ...message,
            metadata: {
              ...(typeof version.metadata === "object" && version.metadata !== null
                ? version.metadata
                : {}),
              ...(typeof message.metadata === "object" && message.metadata !== null
                ? message.metadata
                : {}),
            },
          }
        : version,
    );
  }, [versions, message]);

  const [selectedVersionIndex, setSelectedVersionIndex] = useState<number>(() =>
    Math.max(0, versionList.length - 1),
  );

  const prevLengthRef = useRef(versionList.length);
  useEffect(() => {
    if (versionList.length > prevLengthRef.current) {
      setSelectedVersionIndex(versionList.length - 1);
    }
    prevLengthRef.current = versionList.length;
  }, [versionList.length]);

  const selectedBranchIndex = message ? versionList.findIndex((item) => item.id === message.id) : -1;
  const activeIndex = Math.min(
    Math.max(0, selectedVersionIndex),
    Math.max(0, versionList.length - 1),
  );
  const resolvedIndex = selectedBranchIndex >= 0 ? selectedBranchIndex : activeIndex;
  const displayMessage = versionList[resolvedIndex];

  const activeCitations = useMemo(() => {
    if (!displayMessage) return [];
    if (citedSourcesMap) {
      return citedSourcesMap.get(displayMessage.id) ?? [];
    }
    return citedSources ?? [];
  }, [displayMessage, citedSourcesMap, citedSources]);

  const handlePreviousVersion = () => {
    if (onSelectVersion) {
      onSelectVersion(versionList[Math.max(0, resolvedIndex - 1)].id);
    } else {
      setSelectedVersionIndex((i) => Math.max(0, i - 1));
    }
  };

  const handleNextVersion = () => {
    if (onSelectVersion) {
      onSelectVersion(versionList[Math.min(versionList.length - 1, resolvedIndex + 1)].id);
    } else {
      setSelectedVersionIndex((i) => Math.min(versionList.length - 1, i + 1));
    }
  };

  return {
    displayMessage,
    activeCitations,
    versionCount: versionList.length,
    effectiveVersionIndex: resolvedIndex,
    handlePreviousVersion,
    handleNextVersion,
  };
}

type TextPart = { type: "text"; text: string; state?: "streaming" | "done" };
type PreparedAssistantPart = ReturnType<typeof prepareReferenceMessage> & { id: string };
type ReasoningPart = { type: "reasoning"; text: string; state?: "streaming" | "done" };

const textPartIds = new WeakMap<TextPart, string>();
let nextTextPartId = 0;

function getTextPartId(part: TextPart): string {
  let id = textPartIds.get(part);
  if (!id) {
    id = `text-part-${nextTextPartId++}`;
    textPartIds.set(part, id);
  }
  return id;
}

function isTextPart(part: UIMessage["parts"][number]): part is TextPart {
  const candidate = part as unknown as TextPart;
  return candidate.type === "text" && typeof candidate.text === "string";
}

function isReasoningPart(part: UIMessage["parts"][number]): part is ReasoningPart {
  const candidate = part as unknown as ReasoningPart;
  return candidate.type === "reasoning" && typeof candidate.text === "string";
}

function isLivePart(part: TextPart | ReasoningPart): boolean {
  return part.state === "streaming";
}

function getReasoningText(parts: UIMessage["parts"]): string {
  return parts
    .filter((p): p is { type: "reasoning"; text: string } => p.type === "reasoning")
    .map((p) => p.text)
    .join("\n\n");
}

const EMPTY_PARTS: UIMessage["parts"] = [];

type MessageComponents = NonNullable<MessageResponseProps["components"]>;

function useAssistantMessageContent(
  message: UIMessage | undefined,
  citedSources: CitedSourceDTO[],
) {
  const parts = message?.parts ?? EMPTY_PARTS;
  const hasStreamingText = parts.some((part) => isTextPart(part) && isLivePart(part));
  const hasStreamingReasoning = parts.some((part) => isReasoningPart(part) && isLivePart(part));
  const isStreaming = hasStreamingText || hasStreamingReasoning;
  const isReasoningStreaming = hasStreamingReasoning && !hasStreamingText;
  const reasoningText = useMemo(() => getReasoningText(parts), [parts]);
  const citationFingerprint = useMemo(
    () => citedSources.map((s) => `${s.id}:${s.citationKey}:${s.number ?? ""}:${s.title}`).join("|"),
    [citedSources],
  );
  const referencesByKey = useMemo(
    () => new Map(citedSources.map((source) => [source.citationKey.toUpperCase(), source])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [citationFingerprint],
  );
  const messageComponents = useMemo<MessageComponents>(
    () => ({
      a: ({ href, children, ...props }) => {
        const referenceKey = getReferenceKeyFromHref(href);
        if (referenceKey) {
          const reference = referencesByKey.get(referenceKey.toUpperCase());
          if (isStreaming || (reference && typeof reference.number !== "number")) {
            return <CitationPendingBadge />;
          }
          if (reference) return <CitationHoverCard reference={reference}>{children}</CitationHoverCard>;
          return <span className="font-medium text-muted-foreground">{children}</span>;
        }
        return (
          <a
            {...props}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-muted-foreground underline decoration-1 underline-offset-2 transition-colors hover:text-foreground focus-visible:text-foreground"
          >
            {children}
          </a>
        );
      },
    }),
    [referencesByKey, isStreaming],
  );
  const { preparedParts, remainingReferences, fullPlainText, hasTextParts } = useMemo(() => {
    const textParts = parts.filter(isTextPart);
    const nextPreparedParts: PreparedAssistantPart[] = textParts.map((part) => ({
      id: getTextPartId(part),
      ...prepareReferenceMessage(part.text, citedSources, isStreaming),
    }));
    const inlineCitationKeys = new Set(
      nextPreparedParts.flatMap((part) => [...part.inlineCitationKeys]),
    );
    return {
      preparedParts: nextPreparedParts,
      remainingReferences: citedSources.filter(
        (source) => !inlineCitationKeys.has(source.citationKey),
      ),
      fullPlainText: textParts.map((part) => part.text).join("\n\n"),
      hasTextParts: textParts.length > 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts, citationFingerprint, isStreaming]);
  const noEvidence = noEvidenceMetadataOf(message?.metadata);
  return {
    isEmpty: !hasTextParts && reasoningText.length === 0,
    isReasoningStreaming,
    isStreaming,
    messageComponents,
    preparedParts,
    reasoningText,
    fullPlainText,
    noEvidence,
    remainingReferences,
  };
}

function AssistantReasoning({
  content,
}: {
  content: ReturnType<typeof useAssistantMessageContent>;
}) {
  if (!content.reasoningText) return null;
  return (
    <Reasoning isStreaming={content.isReasoningStreaming}>
      <ReasoningTrigger />
      <ReasoningContent>{content.reasoningText}</ReasoningContent>
    </Reasoning>
  );
}

function AssistantResponses({
  messageId,
  content,
}: {
  messageId: string;
  content: ReturnType<typeof useAssistantMessageContent>;
}) {
  return content.preparedParts.map((part) => (
    <MessageResponse
      key={`${messageId}-${part.id}`}
      components={content.messageComponents}
      isStreaming={content.isStreaming}
    >
      {part.markdown}
    </MessageResponse>
  ));
}

function EmptyAssistantMessage() {
  const { t } = useTranslation("chat");
  return (
    <Message
      className="[content-visibility:auto] [contain-intrinsic-size:auto_100px]"
      from="assistant"
    >
      <span className="sr-only">{t("sender.assistant")}</span>
      <MessageContent>
        <MessageResponse> </MessageResponse>
      </MessageContent>
    </Message>
  );
}
