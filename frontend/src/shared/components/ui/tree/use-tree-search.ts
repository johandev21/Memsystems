import { useMemo, useState, useCallback } from "react";

export interface TreeSearchItem {
  id: string;
  name: string;
  folderId?: string | null;
  keywords?: readonly string[];
}

export interface TreeSearchFolder {
  id: string;
  name: string;
  parentId?: string | null;
  keywords?: readonly string[];
}

export interface UseTreeSearchOptions<TItem extends TreeSearchItem, TFolder extends TreeSearchFolder> {
  items: readonly TItem[] | undefined;
  folders: readonly TFolder[] | undefined;
  query?: string;
  onQueryChange?: (query: string) => void;
  isSearchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
}

export interface UseTreeSearchResult {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  toggleSearch: () => void;
  clearSearch: () => void;
  isSearching: boolean;
  matchCount: number;
  matchingItemIds: Set<string>;
  matchingFolderIds: Set<string>;
  directlyMatchedFolderIds: Set<string>;
  visibleFolderIds: Set<string>;
  ancestorOnlyFolderIds: Set<string>;
  expandedFolderIds: Set<string>;
  isItemVisible: (itemId: string, folderId?: string | null) => boolean;
  isFolderVisible: (folderId: string) => boolean;
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query).trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

function matchesAllTokens(
  name: string,
  keywords: readonly string[] | undefined,
  tokens: readonly string[],
): boolean {
  const searchableTexts = [normalizeSearchText(name)];
  if (keywords && keywords.length > 0) {
    for (const keyword of keywords) {
      if (keyword) searchableTexts.push(normalizeSearchText(keyword));
    }
  }
  return tokens.every((token) => searchableTexts.some((text) => text.includes(token)));
}

export function useTreeSearch<TItem extends TreeSearchItem, TFolder extends TreeSearchFolder>({
  items,
  folders,
  query: controlledQuery,
  onQueryChange,
  isSearchOpen: controlledIsSearchOpen,
  onSearchOpenChange,
}: UseTreeSearchOptions<TItem, TFolder>): UseTreeSearchResult {
  const [internalQuery, setInternalQuery] = useState("");
  const [internalIsSearchOpen, setInternalIsSearchOpen] = useState(false);

  const isQueryControlled = controlledQuery !== undefined;
  const isOpenControlled = controlledIsSearchOpen !== undefined;
  const searchQuery = controlledQuery ?? internalQuery;
  const isSearchOpen = controlledIsSearchOpen ?? internalIsSearchOpen;

  const setSearchQuery = useCallback(
    (nextQuery: string) => {
      if (!isQueryControlled) {
        setInternalQuery(nextQuery);
      }
      onQueryChange?.(nextQuery);
    },
    [isQueryControlled, onQueryChange],
  );

  const setIsSearchOpen = useCallback(
    (nextOpen: boolean) => {
      if (!isOpenControlled) {
        setInternalIsSearchOpen(nextOpen);
      }
      onSearchOpenChange?.(nextOpen);
    },
    [isOpenControlled, onSearchOpenChange],
  );

  const queryTokens = useMemo(() => tokenizeSearchQuery(searchQuery), [searchQuery]);
  const isSearching = isSearchOpen && queryTokens.length > 0;

  const toggleSearch = useCallback(() => {
    const nextOpen = !isSearchOpen;
    if (!nextOpen) {
      setSearchQuery("");
    }
    setIsSearchOpen(nextOpen);
  }, [isSearchOpen, setIsSearchOpen, setSearchQuery]);

  const clearSearch = useCallback(() => {
    setSearchQuery("");
  }, [setSearchQuery]);

  const {
    matchingItemIds,
    directlyMatchedFolderIds,
    visibleFolderIds,
    ancestorOnlyFolderIds,
    expandedFolderIds,
    matchCount,
    folderParentMap,
    itemFolderMap,
  } = useMemo(() => {
    const nextFolderParentMap = new Map<string, string | null>();
    const nextItemFolderMap = new Map<string, string | null>();

    for (const folder of folders ?? []) {
      nextFolderParentMap.set(folder.id, folder.parentId ?? null);
    }
    for (const item of items ?? []) {
      nextItemFolderMap.set(item.id, item.folderId ?? null);
    }

    if (!isSearching) {
      return {
        matchingItemIds: new Set<string>(),
        directlyMatchedFolderIds: new Set<string>(),
        visibleFolderIds: new Set<string>(),
        ancestorOnlyFolderIds: new Set<string>(),
        expandedFolderIds: new Set<string>(),
        matchCount: 0,
        folderParentMap: nextFolderParentMap,
        itemFolderMap: nextItemFolderMap,
      };
    }

    const foldersWithChildren = new Set<string>();
    const childFoldersByParent = new Map<string, string[]>();
    for (const folder of folders ?? []) {
      if (folder.parentId && nextFolderParentMap.has(folder.parentId)) {
        foldersWithChildren.add(folder.parentId);
        const list = childFoldersByParent.get(folder.parentId);
        if (list) list.push(folder.id);
        else childFoldersByParent.set(folder.parentId, [folder.id]);
      }
    }
    for (const item of items ?? []) {
      if (item.folderId && nextFolderParentMap.has(item.folderId)) {
        foldersWithChildren.add(item.folderId);
      }
    }

    const matchedItems = new Set<string>();
    const directFolders = new Set<string>();
    const visibleFolders = new Set<string>();
    const expandedFolders = new Set<string>();

    const addAncestors = (startFolderId: string | null | undefined) => {
      let currentId = startFolderId ?? null;
      const visited = new Set<string>();
      while (currentId && nextFolderParentMap.has(currentId) && !visited.has(currentId)) {
        visited.add(currentId);
        visibleFolders.add(currentId);
        expandedFolders.add(currentId);
        currentId = nextFolderParentMap.get(currentId) ?? null;
      }
    };

    const expandSubtree = (rootFolderId: string) => {
      const queue = [rootFolderId];
      const visited = new Set<string>();
      while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (visited.has(currentId)) continue;
        visited.add(currentId);
        if (foldersWithChildren.has(currentId)) {
          expandedFolders.add(currentId);
        }
        const children = childFoldersByParent.get(currentId);
        if (children) {
          for (const childId of children) {
            queue.push(childId);
          }
        }
      }
    };

    for (const folder of folders ?? []) {
      if (matchesAllTokens(folder.name, folder.keywords, queryTokens)) {
        directFolders.add(folder.id);
        visibleFolders.add(folder.id);
        expandSubtree(folder.id);
        addAncestors(folder.parentId);
      }
    }

    for (const item of items ?? []) {
      if (matchesAllTokens(item.name, item.keywords, queryTokens)) {
        matchedItems.add(item.id);
        addAncestors(item.folderId);
      }
    }

    const ancestorOnlyFolders = new Set<string>();
    for (const folderId of visibleFolders) {
      if (!directFolders.has(folderId)) {
        ancestorOnlyFolders.add(folderId);
      }
    }

    return {
      matchingItemIds: matchedItems,
      directlyMatchedFolderIds: directFolders,
      visibleFolderIds: visibleFolders,
      ancestorOnlyFolderIds: ancestorOnlyFolders,
      expandedFolderIds: expandedFolders,
      matchCount: matchedItems.size + directFolders.size,
      folderParentMap: nextFolderParentMap,
      itemFolderMap: nextItemFolderMap,
    };
  }, [items, folders, isSearching, queryTokens]);

  const hasDirectlyMatchedFolderInChain = useCallback(
    (startFolderId: string | null | undefined): boolean => {
      let currentId = startFolderId ?? null;
      const visited = new Set<string>();
      while (currentId && !visited.has(currentId)) {
        if (directlyMatchedFolderIds.has(currentId)) return true;
        visited.add(currentId);
        currentId = folderParentMap.get(currentId) ?? null;
      }
      return false;
    },
    [directlyMatchedFolderIds, folderParentMap],
  );

  const isItemVisible = useCallback(
    (itemId: string, folderId?: string | null) => {
      if (!isSearching) return true;
      if (matchingItemIds.has(itemId)) return true;
      const effectiveFolderId = folderId !== undefined ? folderId : itemFolderMap.get(itemId);
      return hasDirectlyMatchedFolderInChain(effectiveFolderId);
    },
    [isSearching, matchingItemIds, itemFolderMap, hasDirectlyMatchedFolderInChain],
  );

  const isFolderVisible = useCallback(
    (folderId: string) => {
      if (!isSearching) return true;
      if (visibleFolderIds.has(folderId)) return true;
      return hasDirectlyMatchedFolderInChain(folderParentMap.get(folderId));
    },
    [isSearching, visibleFolderIds, folderParentMap, hasDirectlyMatchedFolderInChain],
  );

  return {
    searchQuery,
    setSearchQuery,
    isSearchOpen,
    setIsSearchOpen,
    toggleSearch,
    clearSearch,
    isSearching,
    matchCount,
    matchingItemIds,
    matchingFolderIds: visibleFolderIds,
    directlyMatchedFolderIds,
    visibleFolderIds,
    ancestorOnlyFolderIds,
    expandedFolderIds,
    isItemVisible,
    isFolderVisible,
  };
}
