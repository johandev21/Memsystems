import { createContext, useContext } from "react";

export const DEFAULT_MODEL_ID = "nvidia/nemotron-3.5-super-vl";

const MODEL_ID_ALIASES: Record<string, string> = {
  "kimi/kimi-k3": "moonshotai/kimi-k3",
  "kimi/kimi-k2.6": "moonshotai/kimi-k2.6",
  "deepseek/deepseek-v3": "deepseek/deepseek-v3.2",
  "google/gemini-3.6-pro": "google/gemini-2.5-pro",
  "google/gemini-3.6-thinking": "google/gemini-3.8-flash",
};

// Keep manual model switches in memory for the current app session only so
// every fresh app load starts each notebook on DEFAULT_MODEL_ID.
const sessionModels = new Map<string, string>();

export function resolveModelId(modelId: string): string {
  return MODEL_ID_ALIASES[modelId] ?? modelId;
}

export function getPersistedModel(notebookId: string): string {
  const stored = sessionModels.get(notebookId) ?? DEFAULT_MODEL_ID;
  return resolveModelId(stored);
}

export function setPersistedModel(notebookId: string, modelId: string): void {
  sessionModels.set(notebookId, resolveModelId(modelId));
}

export function resetSessionModels(): void {
  sessionModels.clear();
}

export interface NotebookModelContextValue {
  selectedModel: string;
  setSelectedModel: (modelId: string) => void;
  model: string;
  setModel: (modelId: string) => void;
}

export const NotebookModelContext = createContext<NotebookModelContextValue | null>(null);

export function useNotebookModel(): NotebookModelContextValue {
  const context = useContext(NotebookModelContext);
  if (!context) {
    throw new Error("useNotebookModel must be used within a NotebookModelProvider");
  }
  return context;
}
