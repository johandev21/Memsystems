import { useTranslation } from "react-i18next";
import { FileUploadMode } from "../file-upload-mode";
import { WebSearchComposer } from "../web-search-composer";

export interface AddSourceMenuBlockProps {
  notebookId: string;
  onSelectUrlMode: () => void;
  onSelectTextMode: () => void;
  onUploadFiles: (files: File[]) => void;
  remainingStorageHint?: string | null;
}

export function AddSourceMenuBlock({
  notebookId,
  onSelectUrlMode,
  onSelectTextMode,
  onUploadFiles,
  remainingStorageHint,
}: AddSourceMenuBlockProps) {
  const { t } = useTranslation("sources");
  return (
    <>
      <WebSearchComposer notebookId={notebookId} />

      <div className="flex items-center gap-3" aria-hidden="true">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs font-medium text-muted-foreground">{t("menu.orAddDirectly")}</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <FileUploadMode
        onSelectUrlMode={onSelectUrlMode}
        onSelectTextMode={onSelectTextMode}
        onUploadFiles={onUploadFiles}
        isUploading={false}
        busy={false}
        remainingStorageHint={remainingStorageHint}
      />
    </>
  );
}
