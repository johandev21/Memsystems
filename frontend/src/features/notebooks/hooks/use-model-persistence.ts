import { useCallback, useContext, useState } from "react";
import {
  NotebookModelContext,
  getPersistedModel,
  resolveModelId,
  setPersistedModel,
} from "../context/notebook-model-state";

export function useModelPersistence(notebookId: string) {
  const context = useContext(NotebookModelContext);
  const [localModel, setLocalModel] = useState<string>(() => getPersistedModel(notebookId));

  const persistModel = useCallback(
    (id: string) => {
      const resolved = resolveModelId(id);
      setPersistedModel(notebookId, resolved);
      setLocalModel(resolved);
    },
    [notebookId],
  );

  if (context) {
    return {
      model: context.selectedModel,
      setModel: context.setSelectedModel,
      selectedModel: context.selectedModel,
      setSelectedModel: context.setSelectedModel,
    };
  }

  return {
    model: localModel,
    setModel: persistModel,
    selectedModel: localModel,
    setSelectedModel: persistModel,
  };
}
