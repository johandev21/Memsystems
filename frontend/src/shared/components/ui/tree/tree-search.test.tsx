import { createRef } from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  HighlightMatch,
  TreeSearchBar,
  useSearchAwareFolderExpansion,
  useTreeSearch,
  type TreeSearchFolder,
  type TreeSearchItem,
} from "./index";

describe("useTreeSearch", () => {
  const sampleFolders: TreeSearchFolder[] = [
    { id: "root-sci", name: "Sciences", parentId: null },
    { id: "sub-bio", name: "Biología", parentId: "root-sci", keywords: ["life", "cells"] },
    { id: "sub-bio-lab", name: "Labs", parentId: "sub-bio" },
    { id: "sub-phys", name: "Physics", parentId: "root-sci" },
    { id: "empty-folder", name: "Álgebra", parentId: null },
  ];

  const sampleItems: TreeSearchItem[] = [
    { id: "item-1", name: "Cálculo Integral", folderId: "sub-phys", keywords: ["flashcards", "math"] },
    { id: "item-2", name: "Thermodynamics", folderId: "sub-phys", keywords: ["summary"] },
    { id: "item-3", name: "Mitosis Lab", folderId: "sub-bio-lab", keywords: ["quiz"] },
    { id: "item-4", name: "Cell Structure", folderId: "sub-bio", keywords: ["notes"] },
    { id: "item-root", name: "Syllabus Overview", folderId: null, keywords: ["guide"] },
  ];

  it("supports uncontrolled isSearchOpen and query", () => {
    const { result } = renderHook(() =>
      useTreeSearch({ items: sampleItems, folders: sampleFolders }),
    );

    expect(result.current.isSearchOpen).toBe(false);
    expect(result.current.isSearching).toBe(false);

    act(() => {
      result.current.toggleSearch();
    });
    expect(result.current.isSearchOpen).toBe(true);
    expect(result.current.isSearching).toBe(false);

    act(() => {
      result.current.setSearchQuery("thermo");
    });
    expect(result.current.isSearching).toBe(true);
    expect(result.current.matchCount).toBe(1);
    expect(result.current.matchingItemIds).toEqual(new Set(["item-2"]));

    act(() => {
      result.current.toggleSearch();
    });
    expect(result.current.isSearchOpen).toBe(false);
    expect(result.current.searchQuery).toBe("");
    expect(result.current.isSearching).toBe(false);
  });

  it("supports controlled isSearchOpen and onSearchOpenChange", () => {
    const onSearchOpenChange = vi.fn();
    const onQueryChange = vi.fn();

    const { result, rerender } = renderHook(
      ({ isSearchOpen, query }) =>
        useTreeSearch({
          items: sampleItems,
          folders: sampleFolders,
          isSearchOpen,
          onSearchOpenChange,
          query,
          onQueryChange,
        }),
      { initialProps: { isSearchOpen: false, query: "thermo" } },
    );

    expect(result.current.isSearchOpen).toBe(false);
    expect(result.current.isSearching).toBe(false);

    act(() => {
      result.current.setIsSearchOpen(true);
    });
    expect(onSearchOpenChange).toHaveBeenCalledWith(true);
    // Controlled: stays false until prop updates
    expect(result.current.isSearchOpen).toBe(false);

    rerender({ isSearchOpen: true, query: "thermo" });
    expect(result.current.isSearchOpen).toBe(true);
    expect(result.current.isSearching).toBe(true);
    expect(result.current.matchCount).toBe(1);

    // toggleSearch closes and clears controlled query
    act(() => {
      result.current.toggleSearch();
    });
    expect(onSearchOpenChange).toHaveBeenCalledWith(false);
    expect(onQueryChange).toHaveBeenCalledWith("");
  });

  it("auto-expands deeply nested collapsed folders for matched items", () => {
    const { result } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "mitosis",
      }),
    );

    expect(result.current.matchingItemIds).toEqual(new Set(["item-3"]));
    expect(result.current.expandedFolderIds).toEqual(new Set(["sub-bio-lab", "sub-bio", "root-sci"]));
    expect(result.current.visibleFolderIds).toEqual(new Set(["sub-bio-lab", "sub-bio", "root-sci"]));
    expect(result.current.ancestorOnlyFolderIds).toEqual(new Set(["sub-bio-lab", "sub-bio", "root-sci"]));
    expect(result.current.directlyMatchedFolderIds.size).toBe(0);
  });

  it("hides unrelated siblings inside ancestor-only folders (no sibling leak)", () => {
    const { result } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "thermo",
      }),
    );

    // sub-phys and root-sci are ancestor-only folders
    expect(result.current.ancestorOnlyFolderIds).toEqual(new Set(["sub-phys", "root-sci"]));
    expect(result.current.isFolderVisible("root-sci")).toBe(true);
    expect(result.current.isFolderVisible("sub-phys")).toBe(true);

    // Unrelated sibling folder under root-sci is hidden
    expect(result.current.isFolderVisible("sub-bio")).toBe(false);
    expect(result.current.isFolderVisible("empty-folder")).toBe(false);

    // Matched item is visible; unrelated sibling item in the SAME folder is hidden!
    expect(result.current.isItemVisible("item-2", "sub-phys")).toBe(true);
    expect(result.current.isItemVisible("item-1", "sub-phys")).toBe(false);
    // Also works when folderId is omitted (uses O(1) itemFolderMap)
    expect(result.current.isItemVisible("item-1")).toBe(false);
    expect(result.current.isItemVisible("item-root", null)).toBe(false);
  });

  it("reveals children of directly matched folders and counts them in matchCount", () => {
    const { result } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "biologia",
      }),
    );

    expect(result.current.directlyMatchedFolderIds).toEqual(new Set(["sub-bio"]));
    expect(result.current.ancestorOnlyFolderIds).toEqual(new Set(["root-sci"]));
    expect(result.current.visibleFolderIds).toEqual(new Set(["sub-bio", "root-sci"]));
    // Directly matched folder with children, its descendant subfolders with children, and its ancestor are expanded
    expect(result.current.expandedFolderIds).toEqual(new Set(["sub-bio", "sub-bio-lab", "root-sci"]));
    expect(result.current.matchCount).toBe(1);

    // Direct child items and nested descendant items/subfolders are visible
    expect(result.current.isItemVisible("item-4", "sub-bio")).toBe(true);
    expect(result.current.isItemVisible("item-3", "sub-bio-lab")).toBe(true);
    expect(result.current.isItemVisible("item-3")).toBe(true);
    expect(result.current.isFolderVisible("sub-bio-lab")).toBe(true);

    // Unrelated siblings under root-sci remain hidden
    expect(result.current.isFolderVisible("sub-phys")).toBe(false);
    expect(result.current.isItemVisible("item-1", "sub-phys")).toBe(false);
  });

  it("does not expand an empty directly matched folder", () => {
    const { result } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "algebra",
      }),
    );

    expect(result.current.directlyMatchedFolderIds).toEqual(new Set(["empty-folder"]));
    expect(result.current.expandedFolderIds.has("empty-folder")).toBe(false);
    expect(result.current.matchCount).toBe(1);
  });

  it("supports diacritic-insensitive, multi-token AND, and keyword matching", () => {
    // Diacritic-insensitive + cross-field (name + keyword) multi-token AND
    const { result: itemMatch } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "calculo flash",
      }),
    );
    expect(itemMatch.current.matchingItemIds).toEqual(new Set(["item-1"]));
    expect(itemMatch.current.matchCount).toBe(1);

    // Non-matching second token fails AND check
    const { result: failedAnd } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "calculo quiz",
      }),
    );
    expect(failedAnd.current.matchCount).toBe(0);

    // Folder keyword matching
    const { result: folderKeyword } = renderHook(() =>
      useTreeSearch({
        items: sampleItems,
        folders: sampleFolders,
        isSearchOpen: true,
        query: "life cells",
      }),
    );
    expect(folderKeyword.current.directlyMatchedFolderIds).toEqual(new Set(["sub-bio"]));
    expect(folderKeyword.current.matchCount).toBe(1);
  });
});

describe("useSearchAwareFolderExpansion", () => {
  it("forwards persisted state when not searching and isolates transient toggles during search", () => {
    const persisted = new Set(["f1"]);
    const onPersistedExpandedChange = vi.fn();

    const { result, rerender } = renderHook(
      ({ isSearching, searchExpandedFolderIds, searchQuery, persistedExpandedIds }) =>
        useSearchAwareFolderExpansion({
          persistedExpandedIds,
          onPersistedExpandedChange,
          isSearching,
          searchExpandedFolderIds,
          searchQuery,
        }),
      {
        initialProps: {
          persistedExpandedIds: persisted,
          isSearching: false,
          searchExpandedFolderIds: new Set<string>(),
          searchQuery: "",
        },
      },
    );

    // Not searching: returns persisted set and forwards updates
    expect(result.current.effectiveExpandedIds).toBe(persisted);
    act(() => {
      result.current.handleExpandedChange(new Set(["f1", "f2"]));
    });
    expect(onPersistedExpandedChange).toHaveBeenCalledTimes(1);
    expect(onPersistedExpandedChange).toHaveBeenCalledWith(new Set(["f1", "f2"]));
    onPersistedExpandedChange.mockClear();

    // Enter search: shows search-expanded folders
    const searchExpanded = new Set(["f2", "f3"]);
    rerender({
      persistedExpandedIds: persisted,
      isSearching: true,
      searchExpandedFolderIds: searchExpanded,
      searchQuery: "bio",
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f2", "f3"]));

    // Collapse a search-expanded folder (f2) -> actually collapses without touching persisted
    act(() => {
      result.current.handleExpandedChange(new Set(["f3"]));
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f3"]));
    expect(onPersistedExpandedChange).not.toHaveBeenCalled();

    // Expand an extra folder (f4) during search -> expands without touching persisted
    act(() => {
      result.current.handleExpandedChange(new Set(["f3", "f4"]));
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f3", "f4"]));
    expect(onPersistedExpandedChange).not.toHaveBeenCalled();

    // Changing searchQuery resets transient overrides
    rerender({
      persistedExpandedIds: persisted,
      isSearching: true,
      searchExpandedFolderIds: searchExpanded,
      searchQuery: "biol",
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f2", "f3"]));

    // Collapse f2 again, then close search -> restores exact pre-search persistedExpandedIds
    act(() => {
      result.current.handleExpandedChange(new Set(["f3"]));
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f3"]));

    rerender({
      persistedExpandedIds: persisted,
      isSearching: false,
      searchExpandedFolderIds: new Set<string>(),
      searchQuery: "",
    });
    expect(result.current.effectiveExpandedIds).toBe(persisted);
    expect(onPersistedExpandedChange).not.toHaveBeenCalled();

    // Re-searching the exact same query starts fresh (no stale collapsed override)
    rerender({
      persistedExpandedIds: persisted,
      isSearching: true,
      searchExpandedFolderIds: searchExpanded,
      searchQuery: "biol",
    });
    expect(result.current.effectiveExpandedIds).toEqual(new Set(["f2", "f3"]));
  });
});

describe("HighlightMatch", () => {
  it("highlights accented characters diacritic-insensitively while preserving original text", () => {
    const { container } = render(<HighlightMatch text="Cálculo Avanzado" query="calculo" />);
    const marks = container.querySelectorAll("mark");
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe("Cálculo");
    expect(container.textContent).toBe("Cálculo Avanzado");
  });

  it("handles decomposed Unicode combining marks cleanly", () => {
    const decomposed = "Ca\u0301lculo";
    const { container } = render(<HighlightMatch text={decomposed} query="calculo" />);
    const marks = container.querySelectorAll("mark");
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe(decomposed);
  });

  it("highlights multiple tokens and merges overlapping ranges", () => {
    const { container, rerender } = render(
      <HighlightMatch text="Biology Ch3 Notes" query="bio ch3" />,
    );
    let marks = container.querySelectorAll("mark");
    expect(Array.from(marks).map((m) => m.textContent)).toEqual(["Bio", "Ch3"]);

    // Overlapping tokens ("biol" + "logy") merge into a single <mark>
    rerender(<HighlightMatch text="Biology Ch3 Notes" query="biol logy" />);
    marks = container.querySelectorAll("mark");
    expect(Array.from(marks).map((m) => m.textContent)).toEqual(["Biology"]);
  });

  it("renders plain text without marks for empty or whitespace query", () => {
    const { container, rerender } = render(<HighlightMatch text="Cálculo" query="" />);
    expect(container.querySelectorAll("mark")).toHaveLength(0);
    expect(container.textContent).toBe("Cálculo");

    rerender(<HighlightMatch text="Cálculo" query="   " />);
    expect(container.querySelectorAll("mark")).toHaveLength(0);
  });
});

describe("TreeSearchBar", () => {
  it("handles ArrowDown, Enter, and Escape keys and exposes ARIA attributes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onClear = vi.fn();
    const onClose = vi.fn();
    const onArrowDown = vi.fn();
    const onEnter = vi.fn();
    const inputRef = createRef<HTMLInputElement>();

    const { rerender } = render(
      <TreeSearchBar
        value="bio"
        onChange={onChange}
        onClear={onClear}
        onClose={onClose}
        onArrowDown={onArrowDown}
        onEnter={onEnter}
        inputRef={inputRef}
        ariaLabel="Search study materials"
        matchCount={3}
        isSearching
      />,
    );

    const searchbox = screen.getByRole("searchbox", { name: "Search study materials" });
    expect(inputRef.current).toBe(searchbox);
    expect(document.activeElement).toBe(searchbox);

    // Match count badge has aria-live="polite" and aria-atomic="true"
    const badge = screen.getByText(/3/);
    expect(badge.getAttribute("aria-live")).toBe("polite");
    expect(badge.getAttribute("aria-atomic")).toBe("true");

    await user.keyboard("{ArrowDown}");
    expect(onArrowDown).toHaveBeenCalledTimes(1);

    await user.keyboard("{Enter}");
    expect(onEnter).toHaveBeenCalledTimes(1);

    // Escape with non-empty value calls onClear
    await user.keyboard("{Escape}");
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    // Escape with empty value calls onClose
    rerender(
      <TreeSearchBar
        value=""
        onChange={onChange}
        onClear={onClear}
        onClose={onClose}
        onArrowDown={onArrowDown}
        onEnter={onEnter}
        inputRef={inputRef}
        placeholder="Filter items"
      />,
    );

    // Falls back aria-label to placeholder when ariaLabel is omitted
    const fallbackBox = screen.getByRole("searchbox", { name: "Filter items" });
    fallbackBox.focus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
