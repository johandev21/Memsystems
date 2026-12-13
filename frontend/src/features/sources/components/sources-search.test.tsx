import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SourcesPanel } from "./sources-panel";
import type { Source } from "../api/sources";
import type { SourceFolder } from "../types/source-folder.types";

const notebookId = "nb-sources-search-test";
const expandedStorageKey = `sources-tree:expanded:${notebookId}`;

function makeSource(overrides: Partial<Source> & Pick<Source, "id" | "title">): Source {
  return {
    notebookId,
    kind: "text",
    url: null,
    contentType: null,
    fileSize: null,
    folderId: null,
    createdAt: "2026-08-11T10:00:00.000Z",
    ...overrides,
  };
}

function makeFolder(
  overrides: Partial<SourceFolder> & Pick<SourceFolder, "id" | "name">,
): SourceFolder {
  return {
    notebookId,
    parentId: null,
    createdAt: "2026-08-11T09:00:00.000Z",
    updatedAt: "2026-08-11T09:00:00.000Z",
    ...overrides,
  };
}

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

function mockTreeFetch(folders: SourceFolder[], sources: Source[]) {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes(`/api/notebooks/${notebookId}/source-folders`)) {
      return new Response(JSON.stringify(folders), { status: 200 });
    }
    if (url.includes(`/api/notebooks/${notebookId}/sources/summary`)) {
      return new Response(JSON.stringify({ count: sources.length }), { status: 200 });
    }
    if (url.includes(`/api/notebooks/${notebookId}/sources`)) {
      return new Response(JSON.stringify({ items: sources, nextCursor: null }), { status: 200 });
    }
    return new Response("{}", { status: 200 });
  });
}

function nestedFixture() {
  const folders: SourceFolder[] = [
    makeFolder({ id: "f-outer", name: "Physics", createdAt: "2026-08-11T09:01:00.000Z" }),
    makeFolder({
      id: "f-inner",
      name: "Mechanics",
      parentId: "f-outer",
      createdAt: "2026-08-11T09:02:00.000Z",
    }),
    makeFolder({ id: "f-sibling", name: "Biology", createdAt: "2026-08-11T09:03:00.000Z" }),
  ];
  const sources: Source[] = [
    makeSource({
      id: "s-quantum",
      title: "Quantum Notes",
      folderId: "f-inner",
      createdAt: "2026-08-11T10:01:00.000Z",
    }),
    makeSource({
      id: "s-cell",
      title: "Cell Structure",
      folderId: "f-sibling",
      createdAt: "2026-08-11T10:02:00.000Z",
    }),
    makeSource({
      id: "s-root",
      title: "Cooking Guide",
      folderId: null,
      createdAt: "2026-08-11T10:03:00.000Z",
    }),
  ];
  return { folders, sources };
}

function treeitemByLabel(name: string): HTMLElement {
  return screen.getByRole("treeitem", { name });
}

describe("SourcesPanel search", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("auto-expands nested collapsed folders transiently, allows toggling without polluting localStorage, and restores pre-search layout on close", async () => {
    localStorage.setItem(expandedStorageKey, JSON.stringify([]));
    const { folders, sources } = nestedFixture();
    mockTreeFetch(folders, sources);

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createTestClient()}>
        <SourcesPanel notebookId={notebookId} onSelectSource={vi.fn()} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Physics" })).not.toBeNull();
      expect(screen.getByRole("treeitem", { name: "Biology" })).not.toBeNull();
      expect(screen.getByRole("treeitem", { name: "Cooking Guide" })).not.toBeNull();
    });

    // Collapse top-level folders so persisted localStorage has [] and both levels are collapsed
    fireEvent.click(treeitemByLabel("Physics"));
    fireEvent.click(treeitemByLabel("Biology"));

    await waitFor(() => {
      expect(screen.queryByRole("treeitem", { name: "Mechanics" })).toBeNull();
      expect(screen.queryByRole("treeitem", { name: "Quantum Notes" })).toBeNull();
      expect(JSON.parse(localStorage.getItem(expandedStorageKey) ?? "null")).toEqual([]);
    });

    // Drag props present before searching
    expect(treeitemByLabel("Physics").getAttribute("aria-roledescription")).toBe("draggable");

    const searchToggle = screen.getByRole("button", { name: /Search sources/i });
    expect(searchToggle.getAttribute("aria-expanded")).toBe("false");

    await user.click(searchToggle);
    expect(searchToggle.getAttribute("aria-expanded")).toBe("true");

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Quantum");

    // Ancestor folders auto-expand and unrelated siblings are hidden
    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Physics" })).not.toBeNull();
      expect(screen.getByRole("treeitem", { name: "Mechanics" })).not.toBeNull();
      expect(screen.getByRole("treeitem", { name: "Quantum Notes" })).not.toBeNull();
    });
    expect(screen.queryByRole("treeitem", { name: "Biology" })).toBeNull();
    expect(screen.queryByRole("treeitem", { name: "Cooking Guide" })).toBeNull();

    // Ancestor-only folders are marked muted
    expect(treeitemByLabel("Physics").getAttribute("data-ancestor-only")).toBe("true");
    expect(treeitemByLabel("Mechanics").getAttribute("data-ancestor-only")).toBe("true");

    // Drag is disabled while searching
    expect(treeitemByLabel("Physics").getAttribute("aria-roledescription")).toBeNull();
    expect(treeitemByLabel("Quantum Notes").getAttribute("aria-roledescription")).toBeNull();

    // Persisted localStorage is untouched
    expect(JSON.parse(localStorage.getItem(expandedStorageKey) ?? "null")).toEqual([]);

    // Toggling an auto-expanded folder during search collapses it transiently without polluting localStorage
    fireEvent.click(treeitemByLabel("Mechanics"));
    await waitFor(() => {
      expect(screen.queryByRole("treeitem", { name: "Quantum Notes" })).toBeNull();
    });
    expect(JSON.parse(localStorage.getItem(expandedStorageKey) ?? "null")).toEqual([]);

    // Pressing Escape once clears query, second Escape closes search and restores focus to toggle button
    fireEvent.keyDown(searchInput, { key: "Escape" });
    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Biology" })).not.toBeNull();
      expect(screen.getByRole("treeitem", { name: "Cooking Guide" })).not.toBeNull();
    });

    // Exact pre-search collapsed state is restored
    expect(screen.queryByRole("treeitem", { name: "Mechanics" })).toBeNull();
    expect(screen.queryByRole("treeitem", { name: "Quantum Notes" })).toBeNull();
    expect(JSON.parse(localStorage.getItem(expandedStorageKey) ?? "null")).toEqual([]);

    fireEvent.keyDown(searchInput, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("searchbox")).toBeNull();
    });
    expect(searchToggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(searchToggle);
  });

  it("navigates only filtered visible items with ArrowDown/ArrowUp and opens first matching source on Enter", async () => {
    localStorage.setItem(expandedStorageKey, JSON.stringify([]));
    const { folders, sources } = nestedFixture();
    mockTreeFetch(folders, sources);
    const onSelectSource = vi.fn();

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createTestClient()}>
        <SourcesPanel notebookId={notebookId} onSelectSource={onSelectSource} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Physics" })).not.toBeNull();
    });

    await user.click(screen.getByRole("button", { name: /Search sources/i }));
    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Quantum");

    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Quantum Notes" })).not.toBeNull();
    });

    // Enter in search bar opens first matching source
    fireEvent.keyDown(searchInput, { key: "Enter" });
    expect(onSelectSource).toHaveBeenCalledWith("s-quantum");

    // ArrowDown from search bar focuses first visible row (Physics)
    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    expect(document.activeElement).toBe(treeitemByLabel("Physics"));

    // ArrowDown traverses only visible search results: Physics -> Mechanics -> Quantum Notes
    fireEvent.keyDown(treeitemByLabel("Physics"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(treeitemByLabel("Mechanics"));

    fireEvent.keyDown(treeitemByLabel("Mechanics"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(treeitemByLabel("Quantum Notes"));

    // Further ArrowDown stays on last visible match (does not jump to hidden siblings)
    fireEvent.keyDown(treeitemByLabel("Quantum Notes"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(treeitemByLabel("Quantum Notes"));

    // ArrowUp moves back to Mechanics
    fireEvent.keyDown(treeitemByLabel("Quantum Notes"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(treeitemByLabel("Mechanics"));
  });

  it("renders a working Clear search button in the empty search state", async () => {
    const { folders, sources } = nestedFixture();
    mockTreeFetch(folders, sources);

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createTestClient()}>
        <SourcesPanel notebookId={notebookId} onSelectSource={vi.fn()} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Cooking Guide" })).not.toBeNull();
    });

    await user.click(screen.getByRole("button", { name: /Search sources/i }));
    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "no-such-source");

    await waitFor(() => {
      expect(screen.getByText(/No matching sources/i)).not.toBeNull();
    });

    // Empty search state has a Clear search button (in addition to the search bar clear icon button)
    const clearButtons = screen.getAllByRole("button", { name: /Clear search/i });
    const emptyStateClearButton = clearButtons.find(
      (btn) => btn.textContent?.trim() === "Clear search",
    );
    expect(emptyStateClearButton).toBeDefined();

    await user.click(emptyStateClearButton!);

    await waitFor(() => {
      expect(screen.getByRole("treeitem", { name: "Cooking Guide" })).not.toBeNull();
      expect((searchInput as HTMLInputElement).value).toBe("");
    });
  });
});
