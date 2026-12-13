import { queryOptions } from "@tanstack/react-query";
import { apiDelete, apiPost, fetchApi, toApiError } from "@/shared/api";

export type { CitationLocator } from "../citations/citation";
import type { CitationLocator } from "../citations/citation";

export interface CitedSourceDTO {
  id: string;
  schemaVersion: number;
  citationKey: string;
  chunkId: string | null;
  chunkIndex: number | null;
  sourceVersionId?: string | null;
  locator?: CitationLocator | null;
  number: number;
  title: string;
  kind: string;
  url: string | null;
  description: string | null;
  quote: string | null;
  isAvailable: boolean;
  sectionPath?: string[] | null;
  context?: string | null;
}

export interface CitedSourceEntry {
  schemaVersion: number;
  citationKey: string;
  sourceId: string;
  chunkId: string | null;
  chunkIndex: number | null;
  sourceVersionId?: string | null;
  locator?: CitationLocator | null;
  number: number;
  title: string | null;
  kind: string | null;
  url: string | null;
  description: string | null;
  quote: string | null;
  sectionPath?: string[] | null;
  context?: string | null;
}

export interface ChatRequestMessage {
  id?: string;
  role: "user" | "assistant" | "system";
  parts: unknown;
  metadata?: unknown;
}

export interface ChatRequest {
  model: string;
  message: ChatRequestMessage | null;
  messages: ChatRequestMessage[];
  language?: string;
  groundingMode?: 'strict' | 'moderate' | 'free';
  parentMessageId?: string | null;
  editMessageId?: string;
  regenerateMessageId?: string;
  sourceIds?: string[];
}

export interface ChatHistoryDTO {
  messages: ChatMessageDTO[];
  selectedMessageId: string | null;
  selectedPathIds: string[];
}

export interface ChatMessageDTO {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string | null;
  parts?: Array<
    | { type: "text"; text: string; state?: "streaming" | "done" }
    | { type: "reasoning"; text: string; state?: "streaming" | "done" }
    | { type: "file"; mediaType: string; url: string; filename?: string }
    | { type: string; [key: string]: unknown }
  > | null;
  metadata?: Record<string, unknown> | null;
  groundingMode?: 'strict' | 'moderate' | 'free';
  citedSourceIds: CitedSourceEntry[] | null;
  citedSources: CitedSourceDTO[];
  createdAt: string;
  parentId?: string | null;
  siblingIndex?: number;
  siblingCount?: number;
  isOnSelectedPath?: boolean;
  isSelected?: boolean;
}

type PrefetchedChatEntry = {
  id: string;
  promise: Promise<ChatHistoryDTO | null>;
};

declare global {
  interface Window {
    __MEMSYSTEMS_PREFETCH_CHAT__?: PrefetchedChatEntry;
  }
}

export const chatMessagesQueryOptions = (notebookId: string) =>
  queryOptions<ChatHistoryDTO>({
    queryKey: ["chat", notebookId, "messages"],
    queryFn: async () => {
      if (typeof window !== "undefined") {
        const prefetched = window.__MEMSYSTEMS_PREFETCH_CHAT__;
        if (prefetched && prefetched.id === notebookId) {
          delete window.__MEMSYSTEMS_PREFETCH_CHAT__;
          try {
            const data = await prefetched.promise;
            if (data && typeof data === "object") {
              return data;
            }
          } catch {
            // Fall back to standard fetchApi request below
          }
        }
      }

      const res = await fetchApi(`/api/notebooks/${notebookId}/chat`);
      if (!res.ok) {
        throw await toApiError(res);
      }
      return res.json() as Promise<ChatHistoryDTO>;
    },
    staleTime: 15_000,
  });

export const clearChatHistory = (notebookId: string) =>
  apiDelete(`/api/notebooks/${notebookId}/chat`);

export const selectChatBranch = (notebookId: string, messageId: string) =>
  apiPost<{ messageId: string }, { selectedMessageId: string }>(
    `/api/notebooks/${notebookId}/chat/selection`,
    { messageId },
  );
