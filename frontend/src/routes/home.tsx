import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/pages/home";
import { HomePageSkeleton } from "@/pages/home/home-page-skeleton";
import { libraryQueryOptions } from "@/features/notebook-library/api/library";
import { parseLibrarySearch, type LibrarySearch } from "@/features/notebook-library/model/search-params";
import i18n from "@/shared/i18n/i18n";

export const Route = createFileRoute("/home")({
  validateSearch: (search: Record<string, unknown>): LibrarySearch => parseLibrarySearch(search),
  loader: ({ context }) => {
    void i18n.loadNamespaces(["notebooks"]).catch(() => {});
    void context.queryClient.prefetchQuery(libraryQueryOptions).catch(() => {});
    if (typeof window !== "undefined") {
      void (
        window.matchMedia("(max-width: 639px)").matches
          ? import("@/features/notebook-library/components/mobile-notebook-library")
          : import("@/features/notebook-library/components/desktop-notebook-library")
      ).catch(() => {});
    }
  },
  component: HomePage,
  pendingComponent: HomePageSkeleton,
});
