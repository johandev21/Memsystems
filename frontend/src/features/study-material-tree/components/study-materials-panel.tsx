import { memo } from "react";
import { preloadMaterialViewer } from "@/features/study-material-viewer";
import { usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { StudyMaterialsTreeContainer } from "./ui/study-materials-tree-container";

export interface StudyMaterialsPanelProps {
  notebookId: string;
  onSelectMaterial: (materialId: string | null) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  isSearchOpen?: boolean;
  onToggleSearch?: () => void;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
}

export const StudyMaterialsPanel = memo(function StudyMaterialsPanel({
  notebookId,
  onSelectMaterial,
  isExpanded,
  onToggleExpand,
  isSearchOpen,
  onToggleSearch,
  searchQuery,
  onSearchQueryChange,
}: StudyMaterialsPanelProps) {
  const viewerPreloadHandlers = usePreloadHandlers(preloadMaterialViewer);

  return (
    <div className="contents" {...viewerPreloadHandlers}>
      <StudyMaterialsTreeContainer
        notebookId={notebookId}
        onMaterialActivate={onSelectMaterial}
        variant="desktop"
        isPanelExpanded={isExpanded}
        onPanelToggle={onToggleExpand}
        isSearchOpen={isSearchOpen}
        onToggleSearch={onToggleSearch}
        searchQuery={searchQuery}
        onSearchQueryChange={onSearchQueryChange}
      />
    </div>
  );
});
