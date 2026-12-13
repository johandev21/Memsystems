import { preloadMaterialViewer } from "@/features/study-material-viewer";
import { usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { StudyMaterialsTreeContainer } from "./ui/study-materials-tree-container";

export interface MobileStudyMaterialsPanelProps {
  notebookId: string;
  onSelectMaterial: (materialId: string | null) => void;
}

export function MobileStudyMaterialsPanel({
  notebookId,
  onSelectMaterial,
}: MobileStudyMaterialsPanelProps) {
  const viewerPreloadHandlers = usePreloadHandlers(preloadMaterialViewer);

  return (
    <div className="contents" {...viewerPreloadHandlers}>
      <StudyMaterialsTreeContainer
        notebookId={notebookId}
        onMaterialActivate={onSelectMaterial}
        variant="mobile"
      />
    </div>
  );
}
