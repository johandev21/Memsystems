import { createFileRoute } from "@tanstack/react-router";
import { modelsQueryOptions } from "@/features/ai/api/models";
import { chatMessagesQueryOptions } from "@/features/notebook-chat/api/chat";
import { notebookQueryOptions } from "@/features/notebooks/api/notebooks";
import { sourceFoldersQueryOptions } from "@/features/sources/api/source-folders";
import { sourceSummaryQueryOptions } from "@/features/sources/api/sources";
import { foldersQueryOptions } from "@/features/study-material-tree/api/folders";
import { studyMaterialsQueryOptions } from "@/features/study-material-viewer/api/study-materials";
import { NotebookPage } from "@/pages/notebooks";
import { NotebookPageSkeleton } from "@/pages/notebooks/notebook-page-skeleton";
import i18n from "@/shared/i18n/i18n";

export const Route = createFileRoute("/notebooks/$notebookId")({
  loader: ({ params, context }) => {
    const { notebookId } = params;
    const { queryClient } = context;

    void i18n.loadNamespaces(["notebooks", "chat", "ai", "sources", "tree"]).catch(() => {});

    void queryClient.prefetchQuery(notebookQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(sourceSummaryQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(sourceFoldersQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(studyMaterialsQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(foldersQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(chatMessagesQueryOptions(notebookId)).catch(() => {});
    void queryClient.prefetchQuery(modelsQueryOptions).catch(() => {});

    if (typeof window !== "undefined") {
      void import("@/features/notebook-chat/components/chat-message-list").catch(() => {});
      if (window.matchMedia("(max-width: 1023px)").matches) {
        void import("@/features/notebooks/components/notebook-workspace/mobile-notebook-layout").catch(() => {});
      } else {
        void import("@/features/notebooks/components/notebook-workspace/desktop-layout").catch(() => {});
        void import("@/features/sources/components/sources-panel").catch(() => {});
        void import("@/features/notebooks/components/shared/studio-resources").catch(() => {});
        void import("@/features/study-material-tree").catch(() => {});
      }
    }
  },
  component: NotebookPage,
  pendingComponent: NotebookPageSkeleton,
});
