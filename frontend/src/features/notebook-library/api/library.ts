import { queryOptions } from "@tanstack/react-query";
import { apiDelete, apiPatch, apiPost, fetchApi, toApiError } from "@/shared/api";
import type { Notebook } from "@/features/notebooks";

export interface LibraryFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryResponse {
  folders: LibraryFolder[];
  notebooks: Notebook[];
}

export interface CreateLibraryFolderInput {
  name: string;
  parentId?: string | null;
}

export interface UpdateLibraryFolderInput {
  name?: string;
  parentId?: string | null;
}

type PrefetchedLibraryEntry = {
  promise: Promise<LibraryResponse | null>;
};

declare global {
  interface Window {
    __MEMSYSTEMS_PREFETCH_LIBRARY__?: PrefetchedLibraryEntry;
  }
}

export const libraryQueryOptions = queryOptions<LibraryResponse>({
  queryKey: ["library"],
  queryFn: async () => {
    if (typeof window !== "undefined") {
      const prefetched = window.__MEMSYSTEMS_PREFETCH_LIBRARY__;
      if (prefetched) {
        delete window.__MEMSYSTEMS_PREFETCH_LIBRARY__;
        try {
          const data = await prefetched.promise;
          if (data && Array.isArray(data.notebooks) && Array.isArray(data.folders)) {
            return data;
          }
        } catch {
          // Fall back to standard fetchApi request below
        }
      }
    }

    const res = await fetchApi("/api/library");
    if (!res.ok) {
      throw await toApiError(res);
    }
    return res.json() as Promise<LibraryResponse>;
  },
  staleTime: 60_000,
});

export const createLibraryFolder = (input: CreateLibraryFolderInput) =>
  apiPost<CreateLibraryFolderInput, LibraryFolder>("/api/library/folders", input);

export const updateLibraryFolder = (id: string, input: UpdateLibraryFolderInput) =>
  apiPatch<UpdateLibraryFolderInput, LibraryFolder>(`/api/library/folders/${id}`, input);

export const deleteLibraryFolder = (id: string) => apiDelete(`/api/library/folders/${id}`);
