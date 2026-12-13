import { createPreloader } from "@/shared/utils/lazy-preload";

export type { GenerateBriefDialogProps } from "./components/GenerateBriefDialog";
export const loadGenerateBriefDialog = () =>
  import("./components/GenerateBriefDialog").then((m) => ({
    default: m.GenerateBriefDialog,
  }));
export const preloadGenerateBriefDialog = createPreloader(loadGenerateBriefDialog, {
  namespaces: ["generation", "notebooks"],
});
export * from "./hooks/use-generation-store";
export * from "./hooks/use-study-material-folder-picker";
export * from "./kind-label";
export type * from "./schemas/editor-schemas";
export * from "./api/generation";
