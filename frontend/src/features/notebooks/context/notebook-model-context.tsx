import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  getPersistedModel,
  NotebookModelContext,
  resolveModelId,
  setPersistedModel,
  type NotebookModelContextValue,
} from "./notebook-model-state";

export interface NotebookModelProviderProps {
  notebookId: string;
  initialModel?: string;
  children: ReactNode;
}

export function NotebookModelProvider({
  notebookId,
  initialModel,
  children,
}: NotebookModelProviderProps) {
  const [selectedModel, setSelectedModelState] = useState<string>(() => {
    return resolveModelId(initialModel ?? getPersistedModel(notebookId));
  });

  const modelSource = `${notebookId}\u0000${initialModel ?? ""}`;
  const [prevModelSource, setPrevModelSource] = useState(modelSource);
  if (prevModelSource !== modelSource) {
    setPrevModelSource(modelSource);
    setSelectedModelState(resolveModelId(initialModel ?? getPersistedModel(notebookId)));
  }

  const setSelectedModel = useCallback(
    (id: string) => {
      const resolved = resolveModelId(id);
      setPersistedModel(notebookId, resolved);
      setSelectedModelState(resolved);
    },
    [notebookId],
  );

  const value: NotebookModelContextValue = useMemo(
    () => ({
      selectedModel,
      setSelectedModel,
      model: selectedModel,
      setModel: setSelectedModel,
    }),
    [selectedModel, setSelectedModel],
  );

  return <NotebookModelContext.Provider value={value}>{children}</NotebookModelContext.Provider>;
}
