import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { createFileSource, type Source } from "../api/sources";
import { isClientSupportedSourceFile } from "../utils/source-upload-actions";
import { useUploadStore } from "./use-upload-store";

export const SOURCE_LIMIT_ERROR_CODES = new Set([
  "STORAGE_LIMIT_REACHED",
  "FILE_TOO_LARGE",
  "UNSUPPORTED_FILE_TYPE",
  "OVER_LIMIT_READ_ONLY",
]);

const MAX_CONCURRENT_FILE_UPLOADS = 3;

type SingleFileSuccessToastKey =
  | "toasts.videoAdded"
  | "toasts.audioAdded"
  | "toasts.imageAdded"
  | "toasts.presentationAdded"
  | "toasts.ebookAdded"
  | "toasts.latexAdded"
  | "toasts.bibtexAdded"
  | "toasts.fileAdded";

type SingleFileFailureToastKey =
  | "toasts.videoUploadFailed"
  | "toasts.audioUploadFailed"
  | "toasts.imageUploadFailed"
  | "toasts.presentationUploadFailed"
  | "toasts.ebookUploadFailed"
  | "toasts.latexUploadFailed"
  | "toasts.bibtexUploadFailed"
  | "toasts.fileUploadFailed";

interface FileClassification {
  modality: Source["modality"];
  successToastKey: SingleFileSuccessToastKey;
  failureToastKey: SingleFileFailureToastKey;
}

function classifySourceFile(file: File): FileClassification {
  const isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv)$/i.test(file.name);
  const isAudio =
    !isVideo &&
    (file.type.startsWith("audio/") || /\.(mp3|m4a|wav|webm|aac|ogg)$/i.test(file.name));
  const isImage =
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|webp|heic|heif|gif|svg|bmp)$/i.test(file.name);
  const isSlides =
    file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    /\.pptx$/i.test(file.name);
  const isEbook = file.type === "application/epub+zip" || /\.epub$/i.test(file.name);
  const isTex = file.type === "application/x-tex" || /\.tex$/i.test(file.name);
  const isBib =
    file.type === "text/x-bibtex" ||
    file.type === "application/x-bibtex" ||
    /\.bib$/i.test(file.name);

  if (isVideo) {
    return {
      modality: "video",
      successToastKey: "toasts.videoAdded",
      failureToastKey: "toasts.videoUploadFailed",
    };
  }
  if (isAudio) {
    return {
      modality: "audio",
      successToastKey: "toasts.audioAdded",
      failureToastKey: "toasts.audioUploadFailed",
    };
  }
  if (isImage) {
    return {
      modality: "image",
      successToastKey: "toasts.imageAdded",
      failureToastKey: "toasts.imageUploadFailed",
    };
  }
  if (isSlides) {
    return {
      modality: "slides",
      successToastKey: "toasts.presentationAdded",
      failureToastKey: "toasts.presentationUploadFailed",
    };
  }
  if (isEbook) {
    return {
      modality: "ebook",
      successToastKey: "toasts.ebookAdded",
      failureToastKey: "toasts.ebookUploadFailed",
    };
  }
  if (isTex) {
    return {
      modality: "document",
      successToastKey: "toasts.latexAdded",
      failureToastKey: "toasts.latexUploadFailed",
    };
  }
  if (isBib) {
    return {
      modality: "document",
      successToastKey: "toasts.bibtexAdded",
      failureToastKey: "toasts.bibtexUploadFailed",
    };
  }
  return {
    modality: "document",
    successToastKey: "toasts.fileAdded",
    failureToastKey: "toasts.fileUploadFailed",
  };
}

export function useSourceFileUpload(notebookId: string) {
  const { t } = useTranslation("sources");
  const queryClient = useQueryClient();
  const addPendingUpload = useUploadStore((state) => state.addPendingUpload);
  const updatePendingUpload = useUploadStore((state) => state.updatePendingUpload);
  const removePendingUpload = useUploadStore((state) => state.removePendingUpload);

  const uploadFiles = useCallback(
    (input: FileList | File[]) => {
      const allFiles = Array.from(input);
      if (allFiles.length === 0) return;

      const supported: File[] = [];
      let unsupportedCount = 0;

      for (const file of allFiles) {
        if (isClientSupportedSourceFile(file)) {
          supported.push(file);
        } else {
          unsupportedCount += 1;
        }
      }

      if (unsupportedCount === 1) {
        toast.error(t("fileUploadMode.unsupportedFileType"));
      } else if (unsupportedCount > 1) {
        toast.error(t("fileUploadMode.unsupportedFilesSkipped", { count: unsupportedCount }));
      }

      if (supported.length === 0) return;

      const queue = supported.map((file) => {
        const abortController = new AbortController();
        const classification = classifySourceFile(file);
        const uploadId = addPendingUpload({
          notebookId,
          kind: "file",
          modality: classification.modality,
          title: file.name,
          abortController,
        });
        return { file, uploadId, abortController, classification };
      });

      const isBatch = queue.length > 1;
      let nextIndex = 0;
      let succeeded = 0;
      let failed = 0;

      const runWorker = async () => {
        while (nextIndex < queue.length) {
          const item = queue[nextIndex];
          nextIndex += 1;

          if (item.abortController.signal.aborted) {
            removePendingUpload(item.uploadId);
            continue;
          }

          try {
            await createFileSource(notebookId, item.file, undefined, item.abortController.signal);
            removePendingUpload(item.uploadId);
            succeeded += 1;
            void queryClient.invalidateQueries({ queryKey: ["sources", notebookId] });
            if (!isBatch) {
              toast.success(t(item.classification.successToastKey));
            }
          } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            if (error.name === "AbortError" || item.abortController.signal.aborted) {
              removePendingUpload(item.uploadId);
              continue;
            }

            const fallbackMessage = t(item.classification.failureToastKey);
            updatePendingUpload(item.uploadId, {
              status: "failed",
              errorMessage: error.message || fallbackMessage,
            });
            failed += 1;
            if (!isBatch) {
              toast.error(error.message || fallbackMessage);
            }
          }
        }
      };

      const workerCount = Math.min(MAX_CONCURRENT_FILE_UPLOADS, queue.length);
      void Promise.all(Array.from({ length: workerCount }, () => runWorker())).then(() => {
        if (succeeded > 0) {
          void queryClient.invalidateQueries({ queryKey: ["sources", notebookId] });
        }

        if (!isBatch) return;

        if (succeeded > 0 && failed === 0) {
          toast.success(t("toasts.filesAdded", { count: succeeded }));
        } else if (succeeded > 0 && failed > 0) {
          toast.warning(t("toasts.filesAddedPartial", { succeeded, failed }));
        } else if (failed > 0) {
          toast.error(t("toasts.filesUploadFailed", { count: failed }));
        }
      });
    },
    [
      notebookId,
      queryClient,
      addPendingUpload,
      updatePendingUpload,
      removePendingUpload,
      t,
    ],
  );

  return { uploadFiles };
}
