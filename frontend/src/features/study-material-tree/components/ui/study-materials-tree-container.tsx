import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchAwareFolderExpansion, useTreeSearch } from "@/shared/components/ui/tree";
import { StudyMaterialsTree, type StudyMaterialsTreeSize } from "./study-materials-tree";
import { StudyMaterialsTreeSkeleton } from "./study-materials-tree-skeleton";
import { StudyMaterialsTreeError } from "./study-materials-tree-error";
import { usePersistentExpandedFolders } from "../model/use-expanded";
import { useProductionTreeAdapter } from "../model/production-adapter";
import type { TreeCommandExecutor } from "../model/commands";
import { MobileStudyMaterialsView } from "../mobile/mobile-study-materials-view";
import { cn } from "@/shared/utils/cn";
import {
  useStudyMaterialsTreeData,
  type StudyMaterialsTreeData,
} from "../../hooks/use-study-materials-tree-data";

export interface StudyMaterialsTreeContainerProps {
  notebookId: string;
  onMaterialActivate?: (materialId: string) => void;
  onCommand?: TreeCommandExecutor;
  size?: StudyMaterialsTreeSize;
  className?: string;
  variant?: "desktop" | "mobile" | "standalone";
  isPanelExpanded?: boolean;
  onPanelToggle?: () => void;
  isSearchOpen?: boolean;
  onToggleSearch?: () => void;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
}

export function StudyMaterialsTreeContainer({
  notebookId,
  onMaterialActivate,
  onCommand,
  size = "sm",
  className,
  variant = "standalone",
  isPanelExpanded: controlledIsPanelExpanded,
  onPanelToggle: onControlledPanelToggle,
  isSearchOpen: controlledIsSearchOpen,
  onToggleSearch: onControlledToggleSearch,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange: onControlledSearchQueryChange,
}: StudyMaterialsTreeContainerProps) {
  const data = useStudyMaterialsTreeData(notebookId);
  const [expandedIds, setExpandedIds] = usePersistentExpandedFolders(notebookId, data.folders);
  const [internalPanelExpanded, setInternalPanelExpanded] = useState(false);

  const isPanelExpanded =
    controlledIsPanelExpanded !== undefined
      ? controlledIsPanelExpanded
      : internalPanelExpanded;
  const handlePanelToggle =
    onControlledPanelToggle ?? (() => setInternalPanelExpanded((v) => !v));

  const handleControlledSearchOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (onControlledToggleSearch && nextOpen !== controlledIsSearchOpen) {
        onControlledToggleSearch();
      }
    },
    [controlledIsSearchOpen, onControlledToggleSearch],
  );

  const search = useTreeSearch({
    items: data.searchItems,
    folders: data.searchFolders,
    query: controlledSearchQuery,
    onQueryChange: onControlledSearchQueryChange,
    isSearchOpen: controlledIsSearchOpen,
    onSearchOpenChange: onControlledToggleSearch ? handleControlledSearchOpenChange : undefined,
  });

  const { effectiveExpandedIds, handleExpandedChange } = useSearchAwareFolderExpansion({
    persistedExpandedIds: expandedIds,
    onPersistedExpandedChange: setExpandedIds,
    isSearching: search.isSearching,
    searchExpandedFolderIds: search.expandedFolderIds,
    searchQuery: search.searchQuery,
  });

  const productionExecute = useProductionTreeAdapter(notebookId);
  const effectiveOnCommand = onCommand ?? productionExecute;

  return (
    <TreeContainerView
      className={className}
      data={data}
      notebookId={notebookId}
      onMaterialActivate={onMaterialActivate}
      effectiveOnCommand={effectiveOnCommand}
      size={size}
      expandedIds={effectiveExpandedIds}
      setExpandedIds={handleExpandedChange}
      isPanelExpanded={isPanelExpanded}
      onPanelToggle={handlePanelToggle}
      variant={variant}
      search={search}
      isSearchOpen={search.isSearchOpen}
      onToggleSearch={search.toggleSearch}
    />
  );
}

interface TreeContainerViewProps extends Omit<TreeLoadedContentProps, "expandedIds" | "search"> {
  notebookId: string;
  data: StudyMaterialsTreeData;
  expandedIds: Set<string>;
  setExpandedIds: TreeLoadedContentProps["setExpandedIds"];
  search: ReturnType<typeof useTreeSearch>;
}

function TreeContainerView({
  className,
  data,
  notebookId,
  onMaterialActivate,
  effectiveOnCommand,
  size,
  expandedIds,
  setExpandedIds,
  isPanelExpanded,
  onPanelToggle,
  variant,
  search,
  isSearchOpen,
  onToggleSearch,
}: TreeContainerViewProps) {
  if (variant === "mobile") {
    return (
      <div data-slot="study-materials-tree-container" className={className}>
        {data.isFetching && data.hasData && <TreeUpdatingIndicator />}
        <MobileStudyMaterialsView
          notebookId={notebookId}
          folders={data.folders}
          materials={data.materials}
          isPending={data.isInitialLoading && !data.hasData}
          isError={data.isError && !data.hasData}
          errorMessage={data.errorMessage}
          onRetryLoad={data.handleRetry}
          onSelectMaterial={(id) => id && onMaterialActivate?.(id)}
          onCommand={effectiveOnCommand}
        />
        {data.isError && data.hasData && <TreeRefreshError onRetry={data.handleRetry} />}
      </div>
    );
  }

  if (data.isInitialLoading && !data.hasData) {
    return (
      <StudyMaterialsTreeSkeleton
        className={cn(isPanelExpanded && "h-full", className)}
      />
    );
  }

  if (data.isError && !data.hasData) {
    return (
      <StudyMaterialsTreeError
        message={data.errorMessage}
        onRetry={data.handleRetry}
        isRetrying={data.isFetching}
      />
    );
  }

  return (
    <TreeLoadedContent
      className={className}
      data={data}
      onMaterialActivate={onMaterialActivate}
      effectiveOnCommand={effectiveOnCommand}
      size={size}
      expandedIds={expandedIds}
      setExpandedIds={setExpandedIds}
      isPanelExpanded={isPanelExpanded}
      onPanelToggle={onPanelToggle}
      variant={variant}
      search={search}
      isSearchOpen={isSearchOpen}
      onToggleSearch={onToggleSearch}
    />
  );
}

interface TreeLoadedContentProps {
  className?: string;
  data: StudyMaterialsTreeData;
  onMaterialActivate?: (materialId: string) => void;
  effectiveOnCommand: TreeCommandExecutor;
  size?: StudyMaterialsTreeSize;
  expandedIds: Set<string>;
  setExpandedIds: (ids: Set<string>) => void;
  isPanelExpanded: boolean;
  onPanelToggle: () => void;
  variant?: StudyMaterialsTreeContainerProps["variant"];
  search: ReturnType<typeof useTreeSearch>;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
}

function TreeLoadedContent({
  className,
  data,
  onMaterialActivate,
  effectiveOnCommand,
  size,
  expandedIds,
  setExpandedIds,
  isPanelExpanded,
  onPanelToggle,
  variant,
  search,
  isSearchOpen,
  onToggleSearch,
}: TreeLoadedContentProps) {
  return (
    <div
      data-slot="study-materials-tree-container"
      className={cn(isPanelExpanded && "h-full flex flex-col min-h-0", className)}
    >
      {data.isFetching && data.hasData && <TreeUpdatingIndicator />}
      <StudyMaterialsTree
        folders={data.folders}
        materials={data.materials}
        onMaterialActivate={onMaterialActivate}
        onCommand={effectiveOnCommand}
        size={size}
        expandedIds={expandedIds}
        onExpandedChange={setExpandedIds}
        isPanelExpanded={isPanelExpanded}
        onPanelToggle={onPanelToggle}
        contentHeight={variant ?? "standalone"}
        searchQuery={search.searchQuery}
        onSearchChange={search.setSearchQuery}
        onClearSearch={search.clearSearch}
        isSearching={search.isSearching}
        ancestorOnlyFolderIds={search.ancestorOnlyFolderIds}
        matchCount={search.matchCount}
        isItemVisible={search.isItemVisible}
        isFolderVisible={search.isFolderVisible}
        isSearchOpen={isSearchOpen}
        onToggleSearch={onToggleSearch}
      />
      {data.isError && data.hasData && <TreeRefreshError onRetry={data.handleRetry} />}
    </div>
  );
}

function TreeUpdatingIndicator() {
  const { t } = useTranslation("tree");
  return (
    <div
      data-slot="study-materials-tree-updating"
      className="h-1 w-full overflow-hidden bg-muted"
      aria-label={t("tree.updating")}
      aria-busy="true"
    >
      <div className="h-full w-1/3 animate-pulse bg-primary/40" />
    </div>
  );
}

function TreeRefreshError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("tree");
  return (
    <div className="p-2 text-xs text-destructive">
      {t("errors.refreshFailed")}{" "}
      <button onClick={onRetry} className="underline">
        {t("errors.retry")}
      </button>
    </div>
  );
}
