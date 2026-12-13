import { Link as LinkIcon, Loader2, Type, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

import {
  ACCEPTED_SOURCE_EXTENSIONS,
  ACCEPTED_SOURCE_MIME_TYPES,
} from "../utils/source-upload-actions";

interface FileUploadModeProps {
  onSelectUrlMode: () => void;
  onSelectTextMode: () => void;
  onUploadFiles: (files: File[]) => void;
  isUploading: boolean;
  busy: boolean;
  remainingStorageHint?: string | null;
}

export function FileUploadMode({
  onSelectUrlMode,
  onSelectTextMode,
  onUploadFiles,
  isUploading,
  busy,
  remainingStorageHint,
}: FileUploadModeProps) {
  const { t } = useTranslation("sources");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (busy) return;
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      onUploadFiles(files);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragEnter = (event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const openFileDialog = () => fileInputRef.current?.click();

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      onUploadFiles(files);
    }
    e.target.value = "";
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center border-2 border-dashed py-10 px-6 rounded-xl ${
        isDragging
          ? "border-primary bg-primary/5"
          : "border-border/60 bg-muted/20"
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_SOURCE_EXTENSIONS.join(",") + "," + ACCEPTED_SOURCE_MIME_TYPES.join(",")}
        className="hidden"
        onChange={handleFileChange}
      />

      <h3 className="mb-1.5 flex items-center gap-2 text-lg font-medium text-foreground">
        {isUploading && <Loader2 className="size-4 animate-spin text-primary" />}
        {isUploading ? t("fileUploadMode.uploading") : t("fileUploadMode.dropFiles")}
      </h3>
      <p className="text-xs text-muted-foreground mb-4 text-center max-w-85">
        {t("fileUploadMode.supportedFormats")}
      </p>
      {remainingStorageHint && (
        <p className="text-xs text-muted-foreground/80 mb-4 text-center tabular-nums">
          {remainingStorageHint}
        </p>
      )}

      <div className="flex flex-wrap justify-center gap-2.5 w-full relative z-10">
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer bg-background px-5 transition-none active:translate-y-0 hover:bg-muted/50"
          onClick={openFileDialog}
          disabled={busy}
        >
          <Upload className="h-4 w-4 mr-2 text-muted-foreground" />
          {t("fileUploadMode.uploadFiles")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer bg-background px-5 transition-none active:translate-y-0 hover:bg-muted/50"
          onClick={onSelectUrlMode}
          disabled={busy}
        >
          <LinkIcon className="h-4 w-4 mr-2 text-info" />
          {t("fileUploadMode.websites")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 cursor-pointer bg-background px-5 transition-none active:translate-y-0 hover:bg-muted/50"
          onClick={onSelectTextMode}
          disabled={busy}
        >
          <Type className="h-4 w-4 mr-2 text-warning" />
          {t("fileUploadMode.copiedText")}
        </Button>
      </div>

      <button
        type="button"
        aria-label={t("fileUploadMode.uploadFile")}
        onClick={openFileDialog}
        disabled={busy}
        className="absolute inset-0 z-0 cursor-pointer disabled:cursor-progress"
      />
    </div>
  );
}
