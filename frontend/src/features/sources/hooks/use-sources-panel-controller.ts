import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from "react";
import {
  flattenVisibleTree,
  getTreeDragData,
  getTreeDropData,
  usePersistentExpandedFolders,
  useSearchAwareFolderExpansion,
  useTreeFocusRegistry,
  useTreeKeyboardNav,
  useTreeSearch,
} from "@/shared/components/ui/tree";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { fetchSourcesPage, type Source, sourcePageQueryKey, sourceSummaryQueryOptions } from "../api/sources";
import { sourceFoldersQueryOptions } from "../api/source-folders";
import type { SourceFolder } from "../types/source-folder.types";
import { buildSourcesTree, canMoveSourcesItem, filterSourcesTree } from "../model/sources-tree";
import { useUploadStore } from "./use-upload-store";
import {
  isSourceProcessing,
  SOURCE_POLL_INTERVAL_MS,
} from "../utils/source-processing";
import { sourceDisplayTitle } from "../utils/source-display-title";
import { useSourceMutations } from "../components/sources-list/use-source-mutations";
import { useSourcesTreeMutations } from "./use-sources-tree-mutations";
import type { MobileSourcesView } from "../components/mobile/mobile-sources-view";
import type { SourcesList } from "../components/sources-list/sources-list";

const MOBILE_LAYOUT_QUERY = "(max-width: 1023px)";

export type SourceDeleteTarget = { id: string; title: string } | null;

export function useSourcesPanelData(
  notebookId: string,
  query: string,
  options?: { enableServerSearch?: boolean },
) {
  const trimmedQuery = query.trim();
  const baseSourcesQuery = useInfiniteQuery({
    queryKey: sourcePageQueryKey(notebookId, ""),
    queryFn: ({ pageParam, signal }) =>
      fetchSourcesPage(notebookId, { cursor: pageParam, query: "", signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(notebookId),
    staleTime: 0,
    refetchInterval: (q) => {
      const current = q.state.data;
      return current?.pages.some((page) => page.items.some(isSourceProcessing))
        ? SOURCE_POLL_INTERVAL_MS
        : false;
    },
  });

  const shouldQueryServer =
    Boolean(notebookId) &&
    Boolean(trimmedQuery) &&
    (options?.enableServerSearch ?? true) &&
    Boolean(baseSourcesQuery.hasNextPage);

  const searchSourcesQuery = useInfiniteQuery({
    queryKey: sourcePageQueryKey(notebookId, trimmedQuery),
    queryFn: ({ pageParam, signal }) =>
      fetchSourcesPage(notebookId, { cursor: pageParam, query: trimmedQuery, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: shouldQueryServer,
    staleTime: 0,
  });

  const {
    data: folders,
    isPending: isFoldersPending,
    isError: isFoldersError,
    refetch: refetchFolders,
  } = useQuery({
    ...sourceFoldersQueryOptions(notebookId),
    enabled: Boolean(notebookId),
  });
  const { data: sourceSummary } = useQuery(sourceSummaryQueryOptions(notebookId));
  const handleRetryLoad = useCallback(() => {
    baseSourcesQuery.refetch();
    if (shouldQueryServer) searchSourcesQuery.refetch();
    refetchFolders();
  }, [baseSourcesQuery, searchSourcesQuery, shouldQueryServer, refetchFolders]);

  const sources = useMemo(() => {
    const baseItems = baseSourcesQuery.data?.pages.flatMap((page) => page.items);
    if (!shouldQueryServer) return baseItems;
    const searchItems = searchSourcesQuery.data?.pages.flatMap((page) => page.items);
    if (!searchItems || searchItems.length === 0) return baseItems;
    if (!baseItems || baseItems.length === 0) return searchItems;
    const seen = new Set(baseItems.map((item) => item.id));
    const merged = [...baseItems];
    for (const item of searchItems) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [baseSourcesQuery.data, searchSourcesQuery.data, shouldQueryServer]);

  return {
    sources,
    sourceSummary,
    hasNextPage: shouldQueryServer ? searchSourcesQuery.hasNextPage : baseSourcesQuery.hasNextPage,
    isFetchingNextPage: shouldQueryServer
      ? searchSourcesQuery.isFetchingNextPage
      : baseSourcesQuery.isFetchingNextPage,
    fetchNextPage: shouldQueryServer
      ? searchSourcesQuery.fetchNextPage
      : baseSourcesQuery.fetchNextPage,
    folders,
    isPending: baseSourcesQuery.isPending || isFoldersPending,
    isError: baseSourcesQuery.isError || isFoldersError,
    handleRetryLoad,
  };
}

export function useSourcesPanelTree(
  notebookId: string,
  folders: SourceFolder[] | undefined,
  sources: Source[] | undefined,
  searchQuery: string,
  setSearchQuery: (query: string) => void,
) {
  const [expandedIds, setExpandedIds] = usePersistentExpandedFolders(
    notebookId,
    folders ?? [],
    "sources-tree:expanded:",
  );
  const search = useTreeSearch({
    items: useMemo(
      () => sources?.map((source) => ({
        id: source.id,
        name: sourceDisplayTitle(source),
        folderId: source.folderId,
        keywords: source.url ? [source.url] : undefined,
      })) ?? [],
      [sources],
    ),
    folders: useMemo(
      () => folders?.map((folder) => ({
        id: folder.id,
        name: folder.name,
        parentId: folder.parentId,
      })) ?? [],
      [folders],
    ),
    query: searchQuery,
    onQueryChange: setSearchQuery,
  });
  const {
    effectiveExpandedIds: effectiveOpenFolderIds,
    handleExpandedChange,
  } = useSearchAwareFolderExpansion({
    persistedExpandedIds: expandedIds,
    onPersistedExpandedChange: setExpandedIds,
    isSearching: search.isSearching,
    searchExpandedFolderIds: search.expandedFolderIds,
    searchQuery: search.searchQuery,
  });
  const expandAll = useCallback(() => {
    if (folders) handleExpandedChange(new Set(folders.map((folder) => folder.id)));
  }, [folders, handleExpandedChange]);
  const collapseAll = useCallback(
    () => handleExpandedChange(new Set()),
    [handleExpandedChange],
  );
  const toggleFolder = useCallback(
    (folderId: string) => {
      const next = new Set(effectiveOpenFolderIds);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      handleExpandedChange(next);
    },
    [effectiveOpenFolderIds, handleExpandedChange],
  );
  const setFolderOpen = useCallback(
    (folderId: string, open: boolean) => {
      const next = new Set(effectiveOpenFolderIds);
      if (open) next.add(folderId);
      else next.delete(folderId);
      handleExpandedChange(next);
    },
    [effectiveOpenFolderIds, handleExpandedChange],
  );
  const canMove = useCallback(
    (itemId: string, targetFolderId: string | null) =>
      canMoveSourcesItem({ folders: folders ?? [], sources: sources ?? [] }, itemId, targetFolderId),
    [folders, sources],
  );

  return {
    expandedIds,
    setExpandedIds,
    expandAll,
    collapseAll,
    toggleFolder,
    setFolderOpen,
    canMove,
    search,
    effectiveOpenFolderIds,
  };
}

export function useSourcesPanelDrag(handleMove: (itemId: string, folderId: string | null) => void) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const dragData = getTreeDragData(event.active.data.current);
    if (dragData) setActiveDragId(dragData.itemId);
  }, []);
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const dragData = getTreeDragData(event.active.data.current);
    const dropData = getTreeDropData(event.over?.data.current);
    setActiveDragId(null);
    if (dragData && dropData) handleMove(dragData.itemId, dropData.folderId);
  }, [handleMove]);
  const handleDragCancel = useCallback(() => setActiveDragId(null), []);
  return { sensors, activeDragId, handleDragStart, handleDragEnd, handleDragCancel };
}

export function useSourcesPanelKeyboard({
  folders,
  sources,
  expandedIds,
  isSearching = false,
  isFolderVisible,
  isItemVisible,
  matchingItemIds,
  activeDragId,
  toggleFolder,
  setFolderOpen,
  onSelectSource,
  requestDeleteFolder,
  setSourceToDelete,
  handleBeginRename,
  handleCreateFolder,
}: {
  folders: SourceFolder[] | undefined;
  sources: Source[] | undefined;
  expandedIds: Set<string>;
  isSearching?: boolean;
  isFolderVisible?: (folderId: string) => boolean;
  isItemVisible?: (itemId: string, folderId?: string | null) => boolean;
  matchingItemIds?: ReadonlySet<string>;
  activeDragId: string | null;
  toggleFolder: (folderId: string) => void;
  setFolderOpen: (folderId: string, open: boolean) => void;
  onSelectSource: (id: string) => void;
  requestDeleteFolder: (folderId: string) => void;
  setSourceToDelete: (target: SourceDeleteTarget) => void;
  handleBeginRename: (id: string) => void;
  handleCreateFolder: (parentId: string | null) => void;
}) {
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const { treeHasFocus, registerTreeSurface, registerNode, focus } =
    useTreeFocusRegistry(setFocusedItemId);
  const visibleItems = useMemo(() => {
    const tree = buildSourcesTree({ folders: folders ?? [], sources: sources ?? [] });
    const effectiveTree = isSearching
      ? filterSourcesTree(tree, { isFolderVisible, isItemVisible })
      : tree;
    return flattenVisibleTree(effectiveTree, expandedIds);
  }, [folders, sources, expandedIds, isSearching, isFolderVisible, isItemVisible]);

  const focusFirstVisibleItem = useCallback(() => {
    const first = visibleItems[0];
    if (first) {
      focus(first.id);
    }
  }, [visibleItems, focus]);

  const openFirstMatchingSource = useCallback(() => {
    const firstMatchingSource =
      visibleItems.find(
        (item) => item.type === "source" && (!matchingItemIds || matchingItemIds.has(item.id)),
      ) ?? visibleItems.find((item) => item.type === "source");
    if (firstMatchingSource) {
      onSelectSource(firstMatchingSource.id);
    }
  }, [visibleItems, matchingItemIds, onSelectSource]);

  const activate = useCallback(
    (node: (typeof visibleItems)[number]) => {
      if (node.type === "folder") toggleFolder(node.id);
      else onSelectSource(node.id);
    },
    [toggleFolder, onSelectSource],
  );
  const requestDelete = useCallback(
    (node: (typeof visibleItems)[number]) => {
      if (node.type === "folder") requestDeleteFolder(node.id);
      else if (node.source) {
        setSourceToDelete({ id: node.source.id, title: sourceDisplayTitle(node.source) });
      }
    },
    [requestDeleteFolder, setSourceToDelete],
  );
  const { handleKeyDown } = useTreeKeyboardNav({
    activeDragItemId: activeDragId,
    visibleItems,
    openFolderIds: expandedIds,
    setFolderOpen,
    focus,
    activate,
    beginRename: handleBeginRename,
    requestDelete,
    createFolder: handleCreateFolder,
  });

  return {
    focusedItemId,
    setFocusedItemId,
    treeHasFocus,
    registerTreeSurface,
    registerNode,
    handleKeyDown,
    focusFirstVisibleItem,
    openFirstMatchingSource,
  };
}

export function useSourcesPanelController(notebookId: string, onSelectSource: (id: string) => void) {
  const isMobileLayout = useMediaQuery(MOBILE_LAYOUT_QUERY);
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const [sourceSearchQuery, setSourceSearchQuery] = useState("");
  const [serverSearchQuery, setServerSearchQuery] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => setServerSearchQuery(sourceSearchQuery), 250);
    return () => window.clearTimeout(timeout);
  }, [sourceSearchQuery]);
  const panelData = useSourcesPanelData(notebookId, serverSearchQuery);
  const {
    sources,
    folders,
    sourceSummary,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    isPending,
    isError,
    handleRetryLoad,
  } = panelData;
  const handleLoadMoreSources = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const tree = useSourcesPanelTree(notebookId, folders, sources, sourceSearchQuery, setSourceSearchQuery);
  const {
    setExpandedIds,
    expandAll,
    collapseAll,
    toggleFolder,
    setFolderOpen,
    canMove,
    search,
    effectiveOpenFolderIds,
  } = tree;

  const {
    editingItemId,
    handleCreateFolder,
    handleBeginRename,
    handleRenameCommit,
    handleRenameCancel,
    handleDeleteFolder,
    handleMove,
  } = useSourcesTreeMutations({ notebookId, folders, canMove, setExpandedIds });

  const drag = useSourcesPanelDrag(handleMove);
  const { sensors, activeDragId, handleDragStart, handleDragEnd, handleDragCancel } = drag;

  const allPendingUploads = useUploadStore((state) => state.pendingUploads);
  const pendingUploads = useMemo(
    () => allPendingUploads.filter((upload) => upload.notebookId === notebookId),
    [allPendingUploads, notebookId],
  );
  const cancelPendingUpload = useUploadStore((state) => state.cancelPendingUpload);

  const {
    sourceToDelete,
    setSourceToDelete,
    deleteMutation,
    retryMutation,
    cancelMutation,
  } = useSourceMutations(notebookId);
  const [folderToDelete, setFolderToDelete] = useState<SourceFolder | null>(null);

  const requestDeleteFolder = useCallback(
    (folderId: string) => {
      const folder = folders?.find((f) => f.id === folderId);
      if (folder) setFolderToDelete(folder);
    },
    [folders],
  );

  const handleDelete = useCallback(
    (source: Source) => setSourceToDelete({ id: source.id, title: sourceDisplayTitle(source) }),
    [setSourceToDelete],
  );
  const handleRetry = useCallback(
    (source: Source) => retryMutation.mutate(source.id),
    [retryMutation],
  );
  const handleCancel = useCallback(
    (source: Source) => cancelMutation.mutate(source.id),
    [cancelMutation],
  );

  const {
    focusedItemId,
    setFocusedItemId,
    treeHasFocus,
    registerTreeSurface,
    registerNode,
    handleKeyDown,
    focusFirstVisibleItem,
    openFirstMatchingSource,
  } = useSourcesPanelKeyboard({
    folders,
    sources,
    expandedIds: effectiveOpenFolderIds,
    isSearching: search.isSearching,
    isFolderVisible: search.isFolderVisible,
    isItemVisible: search.isItemVisible,
    matchingItemIds: search.matchingItemIds,
    activeDragId,
    toggleFolder,
    setFolderOpen,
    onSelectSource,
    requestDeleteFolder,
    setSourceToDelete,
    handleBeginRename,
    handleCreateFolder,
  });
  const hasNoSources =
    !isPending &&
    !isError &&
    (sources?.length ?? 0) === 0 &&
    (folders?.length ?? 0) === 0 &&
    pendingUploads.length === 0;
  const mobileViewProps: ComponentProps<typeof MobileSourcesView> = {
    notebookId,
    sources,
    folders,
    pendingUploads,
    isPending,
    isError,
    hasMoreSources: Boolean(hasNextPage),
    isLoadingMoreSources: isFetchingNextPage,
    onLoadMoreSources: handleLoadMoreSources,
    onRetryLoad: handleRetryLoad,
    onSelectSource,
    onCancelPendingUpload: cancelPendingUpload,
    canMove,
    onMove: handleMove,
    onCreateFolder: handleCreateFolder,
    onDeleteFolder: handleDeleteFolder,
    onDeleteSource: handleDelete,
    onRetrySource: handleRetry,
    onCancelSource: handleCancel,
    deletingId: deleteMutation.isPending ? deleteMutation.variables : undefined,
    retryingId: retryMutation.isPending ? retryMutation.variables : undefined,
    cancellingId: cancelMutation.isPending ? cancelMutation.variables : undefined,
    editingItemId,
    onBeginRename: handleBeginRename,
    onRenameCommit: handleRenameCommit,
    onRenameCancel: handleRenameCancel,
  };
  const sourceListProps: ComponentProps<typeof SourcesList> = {
    sources,
    folders,
    openFolderIds: effectiveOpenFolderIds,
    onToggleFolder: toggleFolder,
    onCreateFolder: handleCreateFolder,
    onExpandAll: expandAll,
    onCollapseAll: collapseAll,
    onMove: handleMove,
    canMove,
    setFolderOpen,
    isPending,
    isError,
    hasMoreSources: Boolean(hasNextPage),
    isLoadingMoreSources: isFetchingNextPage,
    onLoadMoreSources: handleLoadMoreSources,
    hasNoSources,
    scrollElement,
    onSelectSource,
    onDelete: handleDelete,
    onRetry: handleRetry,
    onCancel: handleCancel,
    deletingId: deleteMutation.isPending ? deleteMutation.variables : undefined,
    retryingId: retryMutation.isPending ? retryMutation.variables : undefined,
    cancellingId: cancelMutation.isPending ? cancelMutation.variables : undefined,
    editingItemId,
    onBeginRename: handleBeginRename,
    onRenameCommit: handleRenameCommit,
    onRenameCancel: handleRenameCancel,
    onDeleteFolder: requestDeleteFolder,
    onRetryLoad: handleRetryLoad,
    focusedItemId,
    treeHasFocus,
    registerNode,
    registerTreeSurface,
    onKeyDown: handleKeyDown,
    onFocusItem: setFocusedItemId,
    searchQuery: search.isSearching ? search.searchQuery : "",
    isSearching: search.isSearching,
    ancestorOnlyFolderIds: search.ancestorOnlyFolderIds,
    isItemVisible: search.isItemVisible,
    isFolderVisible: search.isFolderVisible,
    onClearSearch: search.clearSearch,
  };
  const confirmSourceDelete = () => {
    if (!sourceToDelete) return;
    deleteMutation.mutate(sourceToDelete.id);
    setSourceToDelete(null);
  };
  const confirmFolderDelete = () => {
    if (!folderToDelete) return;
    handleDeleteFolder(folderToDelete.id);
    setFolderToDelete(null);
  };

  return {
    isMobileLayout,
    mobileViewProps,
    sourceToDelete,
    setSourceToDelete,
    confirmSourceDelete,
    deleteMutation,
    folderToDelete,
    setFolderToDelete,
    confirmFolderDelete,
    activeDragId,
    handleDragStart,
    handleDragEnd,
    handleDragCancel,
    sensors,
    canMove,
    search,
    handleSearchArrowDown: focusFirstVisibleItem,
    handleSearchEnter: openFirstMatchingSource,
    pendingUploads,
    cancelPendingUpload,
    handleCreateFolder,
    expandAll,
    collapseAll,
    sourceListProps,
    sources,
    sourceCount: sourceSummary?.count ?? 0,
    folders,
    setScrollElement,
  };
}
