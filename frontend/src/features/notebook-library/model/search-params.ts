import type { LibrarySortKey } from "./library-sort";

const VALID_SORT_KEYS = new Set<string>(["name", "updatedAt", "createdAt"]);

export type LibrarySearch = {
  folderId?: string;
  sort?: LibrarySortKey;
};

export function parseLibrarySearch(search: Record<string, unknown>): LibrarySearch {
  const rawFolderId = typeof search.folderId === "string" ? search.folderId.trim() : "";
  const rawSort =
    typeof search.sort === "string" && VALID_SORT_KEYS.has(search.sort)
      ? (search.sort as LibrarySortKey)
      : undefined;

  return {
    ...(rawFolderId ? { folderId: rawFolderId } : {}),
    ...(rawSort ? { sort: rawSort } : {}),
  };
}

export const parseLibrarySearchParams = parseLibrarySearch;
