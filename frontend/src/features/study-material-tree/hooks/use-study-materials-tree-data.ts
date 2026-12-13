import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TreeSearchFolder, TreeSearchItem } from "@/shared/components/ui/tree";
import { foldersQueryOptions } from "../api/folders";
import type { FolderDTO } from "../types/folder.types";
import {
  KIND_LABELS,
  KIND_PLURAL_LABELS,
  getKindLabel,
  getKindPluralLabel,
  studyMaterialsQueryOptions,
  type StudyMaterialDTO,
  type StudyMaterialKind,
} from "@/features/study-material-viewer";

export type { TreeSearchFolder, TreeSearchItem };

function buildMaterialKeywords(
  kind: StudyMaterialKind,
  localizedResourceLabel?: string,
): string[] {
  const candidates = [
    kind,
    KIND_LABELS[kind],
    KIND_PLURAL_LABELS[kind],
    getKindLabel(kind),
    getKindPluralLabel(kind),
    localizedResourceLabel,
  ];
  const unique = new Set<string>();
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) unique.add(trimmed);
  }
  return [...unique];
}

export function mapMaterialsToSearchItems(
  materials: StudyMaterialDTO[],
  getLocalizedResourceLabel?: (kind: StudyMaterialKind) => string,
): TreeSearchItem[] {
  return materials
    .filter((m) => !m.deletedAt)
    .map((m) => ({
      id: m.id,
      name: m.title,
      folderId: m.folderId,
      keywords: buildMaterialKeywords(m.kind, getLocalizedResourceLabel?.(m.kind)),
    }));
}

export function mapFoldersToSearchItems(folders: FolderDTO[]): TreeSearchFolder[] {
  return folders
    .filter((f) => !f.deletedAt)
    .map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId,
    }));
}

const EMPTY_FOLDERS: FolderDTO[] = [];
const EMPTY_MATERIALS: StudyMaterialDTO[] = [];

export function useStudyMaterialsTreeData(notebookId: string) {
  const { t, i18n } = useTranslation(["tree", "notebooks"]);
  const foldersQuery = useQuery({
    ...foldersQueryOptions(notebookId),
    enabled: Boolean(notebookId),
  });
  const materialsQuery = useQuery({
    ...studyMaterialsQueryOptions(notebookId),
    enabled: Boolean(notebookId),
  });

  const folders = foldersQuery.data ?? EMPTY_FOLDERS;
  const materials = materialsQuery.data ?? EMPTY_MATERIALS;

  const isInitialLoading = foldersQuery.isPending || materialsQuery.isPending;
  const isError = foldersQuery.isError || materialsQuery.isError;
  const errorMessage =
    (foldersQuery.error as Error | undefined)?.message ??
    (materialsQuery.error as Error | undefined)?.message ??
    t("tree:errors.loadFailed");
  const isFetching = foldersQuery.isFetching || materialsQuery.isFetching;
  const hasData = foldersQuery.isSuccess && materialsQuery.isSuccess;

  const handleRetry = useCallback(() => {
    void foldersQuery.refetch();
    void materialsQuery.refetch();
  }, [foldersQuery, materialsQuery]);

  const getLocalizedResourceLabel = useCallback(
    (kind: StudyMaterialKind) => {
      switch (kind) {
        case "simple_flashcard":
          return t("notebooks:studio.resources.flashcards");
        case "mind_map":
          return t("notebooks:studio.resources.mindMap");
        case "quiz":
          return t("notebooks:studio.resources.quiz");
        case "roadmap":
          return t("notebooks:studio.resources.roadmap");
        case "slides":
          return t("notebooks:studio.resources.slides");
        case "audio_overview":
          return t("notebooks:studio.resources.audioOverview");
      }
    },
    [t],
  );

  const searchItems = useMemo(
    () => mapMaterialsToSearchItems(materials, getLocalizedResourceLabel),
    // Include i18n.language so getKindLabel/getKindPluralLabel re-evaluate on locale switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [materials, getLocalizedResourceLabel, i18n.language],
  );
  const searchFolders = useMemo(() => mapFoldersToSearchItems(folders), [folders]);

  return {
    folders,
    materials,
    searchItems,
    searchFolders,
    isInitialLoading,
    isError,
    errorMessage,
    isFetching,
    hasData,
    handleRetry,
  };
}

export type StudyMaterialsTreeData = ReturnType<typeof useStudyMaterialsTreeData>;
