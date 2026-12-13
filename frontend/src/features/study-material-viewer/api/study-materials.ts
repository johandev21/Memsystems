import { queryOptions } from "@tanstack/react-query";
import {
  apiDelete,
  apiPatch,
  apiPost,
  createQueryOptions,
  fetchApi,
  toApiError,
} from "@/shared/api";
import type { StudyMaterialDTO, CreateStudyMaterialInput } from "../types/study-material.types";

export interface UpdateStudyMaterialInput {
  title?: string;
  content?: unknown;
}

type PrefetchedStudyMaterialsEntry = {
  id: string;
  promise: Promise<StudyMaterialDTO[] | null>;
};

declare global {
  interface Window {
    __MEMSYSTEMS_PREFETCH_STUDY_MATERIALS__?: PrefetchedStudyMaterialsEntry;
  }
}

export const studyMaterialsQueryOptions = (notebookId: string) =>
  queryOptions<StudyMaterialDTO[]>({
    queryKey: ["study-materials", notebookId],
    queryFn: async () => {
      if (typeof window !== "undefined") {
        const prefetched = window.__MEMSYSTEMS_PREFETCH_STUDY_MATERIALS__;
        if (prefetched && prefetched.id === notebookId) {
          delete window.__MEMSYSTEMS_PREFETCH_STUDY_MATERIALS__;
          try {
            const data = await prefetched.promise;
            if (Array.isArray(data)) {
              return data;
            }
          } catch {
            // Fall back to standard fetchApi request below
          }
        }
      }

      const res = await fetchApi(`/api/notebooks/${notebookId}/study-materials`);
      if (!res.ok) {
        throw await toApiError(res);
      }
      return res.json() as Promise<StudyMaterialDTO[]>;
    },
  });

export const studyMaterialQueryOptions = (materialId: string) =>
  createQueryOptions<StudyMaterialDTO>(
    ["study-material", materialId],
    `/api/study-materials/${materialId}`,
  );

export const createStudyMaterial = (notebookId: string, input: CreateStudyMaterialInput) =>
  apiPost<CreateStudyMaterialInput, StudyMaterialDTO>(
    `/api/notebooks/${notebookId}/study-materials`,
    input,
  );

export const updateStudyMaterial = (materialId: string, input: UpdateStudyMaterialInput) =>
  apiPatch<UpdateStudyMaterialInput, StudyMaterialDTO>(`/api/study-materials/${materialId}`, input);

export const deleteStudyMaterial = (materialId: string) =>
  apiDelete(`/api/study-materials/${materialId}`);

export const duplicateStudyMaterial = (materialId: string) =>
  apiPost<Record<string, never>, StudyMaterialDTO>(
    `/api/study-materials/${materialId}/duplicate`,
    {},
  );

export const moveStudyMaterial = (materialId: string, folderId: string | null) =>
  apiPatch<{ folderId: string | null }, StudyMaterialDTO>(
    `/api/study-materials/${materialId}/move`,
    { folderId },
  );

export const downloadSlidesPptx = async (
  materialId: string,
  filename: string,
  preset?: string,
) => {
  const query = preset ? `?preset=${encodeURIComponent(preset)}` : "";
  const res = await fetchApi(`/api/study-materials/${materialId}/export${query}`);
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.endsWith(".pptx") ? filename : `${filename}.pptx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
