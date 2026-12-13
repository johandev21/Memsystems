import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudyMaterialsTreeContainer } from "./study-materials-tree-container";
import type { FolderDTO } from "@/features/study-material-tree";
import type { StudyMaterialDTO } from "@/features/study-material-viewer";

const notebookId = "nb-search-test";
const storageKey = `study-materials-tree:expanded:${notebookId}`;

function makeFolder(overrides: Partial<FolderDTO> & Pick<FolderDTO, "id" | "name">): FolderDTO {
  return {
    notebookId,
    parentId: null,
    deletedAt: null,
    createdAt: "2026-08-11T09:00:00.000Z",
    updatedAt: "2026-08-11T09:00:00.000Z",
    ...overrides,
  };
}

function makeMaterial(
  overrides: Partial<StudyMaterialDTO> & Pick<StudyMaterialDTO, "id" | "title">,
): StudyMaterialDTO {
  return {
    notebookId,
    kind: "quiz",
    folderId: null,
    content: {},
    options: {},
    deletedAt: null,
    createdAt: "2026-08-11T10:00:00.000Z",
    updatedAt: "2026-08-11T10:00:00.000Z",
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

function mockFetchFor({
  folders = [],
  materials = [],
}: {
  folders?: FolderDTO[];
  materials?: StudyMaterialDTO[];
}) {
  const mock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes(`/api/notebooks/${notebookId}/folders`)) {
      return new Response(JSON.stringify(folders), { status: 200 });
    }
    if (url.includes(`/api/notebooks/${notebookId}/study-materials`)) {
      return new Response(JSON.stringify(materials), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(mock as never);
  return mock;
}

function getTreeItemByText(tree: HTMLElement, text: string): HTMLElement {
  const items = within(tree).getAllByRole("treeitem");
  const match = items.find((item) => item.textContent?.includes(text));
  if (!match) {
    throw new Error(`Could not find treeitem containing "${text}"`);
  }
  return match;
}

describe("StudyMaterialsTreeContainer — search UI & UX", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("auto-expands collapsed ancestor folders, hides unrelated siblings, excludes soft-deleted items, and shows accurate match count", async () => {
    const user = userEvent.setup();
    const folders = [
      makeFolder({ id: "f-root", name: "Mathematics", createdAt: "2026-08-11T09:00:00.000Z" }),
      makeFolder({
        id: "f-sub",
        name: "Analysis",
        parentId: "f-root",
        createdAt: "2026-08-11T09:01:00.000Z",
      }),
      makeFolder({
        id: "f-other",
        name: "History",
        createdAt: "2026-08-11T09:02:00.000Z",
      }),
      makeFolder({
        id: "f-deleted",
        name: "Deleted Derivatives Folder",
        deletedAt: "2026-08-12T00:00:00.000Z",
      }),
    ];
    const materials = [
      makeMaterial({
        id: "m-target",
        title: "Derivatives Practice",
        folderId: "f-sub",
        createdAt: "2026-08-11T10:00:00.000Z",
      }),
      makeMaterial({
        id: "m-sibling",
        title: "Limits Overview",
        folderId: "f-sub",
        createdAt: "2026-08-11T10:01:00.000Z",
      }),
      makeMaterial({
        id: "m-deleted",
        title: "Deleted Derivatives Quiz",
        folderId: "f-sub",
        deletedAt: "2026-08-12T00:00:00.000Z",
      }),
    ];

    // Pre-collapse everything in localStorage
    localStorage.setItem(storageKey, JSON.stringify([]));
    mockFetchFor({ folders, materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    // Collapse root folder so both root and nested folders are collapsed before searching
    await user.click(getTreeItemByText(tree, "Mathematics"));
    expect(getTreeItemByText(tree, "Mathematics").getAttribute("aria-expanded")).toBe("false");
    expect(within(tree).queryByText("Derivatives Practice")).toBeNull();

    const searchToggle = screen.getByRole("button", { name: "Search study materials" });
    expect(searchToggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(searchToggle);
    expect(searchToggle.getAttribute("aria-expanded")).toBe("true");

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Derivatives");

    // Ancestor folders auto-expanded and nested match is visible
    expect(getTreeItemByText(tree, "Mathematics").getAttribute("aria-expanded")).toBe("true");
    expect(getTreeItemByText(tree, "Analysis").getAttribute("aria-expanded")).toBe("true");
    expect(getTreeItemByText(tree, "Derivatives Practice")).toBeTruthy();

    // Unrelated siblings, unrelated folders, and soft-deleted nodes are hidden
    expect(within(tree).queryByText("Limits Overview")).toBeNull();
    expect(within(tree).queryByText("History")).toBeNull();
    expect(within(tree).queryByText("Deleted Derivatives Quiz")).toBeNull();
    expect(within(tree).queryByText("Deleted Derivatives Folder")).toBeNull();

    // Match count excludes soft-deleted items (only 1 match)
    expect(screen.getByText("1 match")).toBeTruthy();
  });

  it("keeps folder toggling transient during search without polluting localStorage and restores pre-search layout on clear/close", async () => {
    const user = userEvent.setup();
    const folders = [
      makeFolder({ id: "f-root", name: "Physics" }),
      makeFolder({ id: "f-sub", name: "Optics", parentId: "f-root" }),
    ];
    const materials = [makeMaterial({ id: "m-1", title: "Snell Law", folderId: "f-sub" })];

    // Start with all folders collapsed
    localStorage.setItem(storageKey, JSON.stringify([]));
    mockFetchFor({ folders, materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    // Collapse Physics so pre-search persisted state is []
    await user.click(getTreeItemByText(tree, "Physics"));
    expect(getTreeItemByText(tree, "Physics").getAttribute("aria-expanded")).toBe("false");
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Search study materials" }));
    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Snell");

    expect(getTreeItemByText(tree, "Physics").getAttribute("aria-expanded")).toBe("true");
    expect(getTreeItemByText(tree, "Optics").getAttribute("aria-expanded")).toBe("true");
    expect(getTreeItemByText(tree, "Snell Law")).toBeTruthy();

    // Toggle Optics closed during search
    await user.click(getTreeItemByText(tree, "Optics"));
    expect(getTreeItemByText(tree, "Optics").getAttribute("aria-expanded")).toBe("false");
    expect(within(tree).queryByText("Snell Law")).toBeNull();

    // localStorage must remain untouched (still [])
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([]);

    // Clear search -> restores exact pre-search collapsed state
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(getTreeItemByText(tree, "Physics").getAttribute("aria-expanded")).toBe("false");
    expect(within(tree).queryByText("Optics")).toBeNull();
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([]);
  });

  it("supports diacritic-insensitive search and material-type keyword search", async () => {
    const user = userEvent.setup();
    const materials = [
      makeMaterial({ id: "m-1", title: "Cálculo Vectorial", kind: "simple_flashcard" }),
      makeMaterial({ id: "m-2", title: "Linear Algebra", kind: "quiz" }),
      makeMaterial({ id: "m-3", title: "World War II", kind: "slides" }),
    ];
    mockFetchFor({ folders: [], materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    await user.click(screen.getByRole("button", { name: "Search study materials" }));
    const searchInput = screen.getByRole("searchbox");

    // Diacritic-insensitive search
    await user.type(searchInput, "calculo");
    expect(getTreeItemByText(tree, "Cálculo Vectorial")).toBeTruthy();
    expect(within(tree).queryByText("Linear Algebra")).toBeNull();
    expect(screen.getByText("1 match")).toBeTruthy();

    // Material-type keyword search ("quiz")
    await user.clear(searchInput);
    await user.type(searchInput, "quiz");
    expect(getTreeItemByText(tree, "Linear Algebra")).toBeTruthy();
    expect(within(tree).queryByText("Cálculo Vectorial")).toBeNull();
    expect(screen.getByText("1 match")).toBeTruthy();

    // Material-type keyword search ("flashcards")
    await user.clear(searchInput);
    await user.type(searchInput, "flashcards");
    expect(getTreeItemByText(tree, "Cálculo Vectorial")).toBeTruthy();
    expect(within(tree).queryByText("World War II")).toBeNull();
  });

  it("renders ancestor-only folders with muted styling during search while directly matched folders stay normal", async () => {
    const user = userEvent.setup();
    const folders = [
      makeFolder({ id: "f-ancestor", name: "Biology" }),
      makeFolder({ id: "f-direct", name: "Genetics Notes" }),
    ];
    const materials = [
      makeMaterial({ id: "m-1", title: "Genetics Review", folderId: "f-ancestor" }),
    ];
    mockFetchFor({ folders, materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    await user.click(screen.getByRole("button", { name: "Search study materials" }));
    await user.type(screen.getByRole("searchbox"), "Genetics");

    const ancestorRow = getTreeItemByText(tree, "Biology");
    const directRow = getTreeItemByText(tree, "Genetics Notes");

    expect(ancestorRow.getAttribute("data-ancestor-only")).toBe("true");
    expect(ancestorRow.querySelector(".text-muted-foreground")).toBeTruthy();

    expect(directRow.getAttribute("data-ancestor-only")).toBeNull();
  });

  it("renders a working Clear search button in the no-results empty state that restores focus to the search input", async () => {
    const user = userEvent.setup();
    const materials = [makeMaterial({ id: "m-1", title: "Thermodynamics" })];
    mockFetchFor({ folders: [], materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    await screen.findByRole("tree", { name: "Study materials" });
    await user.click(screen.getByRole("button", { name: "Search study materials" }));
    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "NonexistentTopic");

    expect(screen.getByText("No study materials found")).toBeTruthy();

    // There are two "Clear search" buttons (input X + empty state CTA); click the visible text button in empty state
    const clearButtons = screen.getAllByRole("button", { name: "Clear search" });
    const emptyStateClearBtn = clearButtons.find((btn) => btn.textContent?.trim() === "Clear search");
    expect(emptyStateClearBtn).toBeTruthy();

    await user.click(emptyStateClearBtn!);

    expect((searchInput as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(searchInput);
    expect(screen.getByRole("tree", { name: "Study materials" })).toBeTruthy();
  });

  it("supports full keyboard flow: ArrowDown to first result, ArrowUp back to search input, Enter to open first material, and Escape to close & restore focus", async () => {
    const user = userEvent.setup();
    const onActivate = vi.fn();
    const folders = [makeFolder({ id: "f-1", name: "Chemistry" })];
    const materials = [
      makeMaterial({ id: "m-1", title: "Organic Chemistry", folderId: "f-1" }),
      makeMaterial({ id: "m-2", title: "Inorganic Chemistry", folderId: "f-1" }),
    ];
    mockFetchFor({ folders, materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} onMaterialActivate={onActivate} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    const searchToggle = screen.getByRole("button", { name: "Search study materials" });
    await user.click(searchToggle);

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Chemistry");

    // ArrowDown from search input moves focus to first visible tree item
    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    const firstRow = getTreeItemByText(tree, "Chemistry");
    expect(document.activeElement).toBe(firstRow);

    // ArrowUp on first visible tree item returns focus to search input
    fireEvent.keyDown(firstRow, { key: "ArrowUp" });
    expect(document.activeElement).toBe(searchInput);

    // Enter in search input opens the first matching material
    fireEvent.keyDown(searchInput, { key: "Enter" });
    expect(onActivate).toHaveBeenCalledWith("m-1");

    // First Escape clears the query
    fireEvent.keyDown(searchInput, { key: "Escape" });
    expect((searchInput as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("searchbox")).toBeTruthy();

    // Second Escape (on empty input) closes search and restores focus to header toggle button
    fireEvent.keyDown(searchInput, { key: "Escape" });
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(document.activeElement).toBe(searchToggle);
  });

  it("falls back roving tabIndex to the first visible item when focused node is filtered out", async () => {
    const user = userEvent.setup();
    const materials = [
      makeMaterial({ id: "m-1", title: "Alpha Notes", createdAt: "2026-08-11T10:00:00.000Z" }),
      makeMaterial({ id: "m-2", title: "Beta Notes", createdAt: "2026-08-11T10:01:00.000Z" }),
    ];
    mockFetchFor({ folders: [], materials });

    render(
      <QueryClientProvider client={createTestClient()}>
        <StudyMaterialsTreeContainer notebookId={notebookId} />
      </QueryClientProvider>,
    );

    const tree = await screen.findByRole("tree", { name: "Study materials" });
    const alphaRow = getTreeItemByText(tree, "Alpha Notes");
    const betaRow = getTreeItemByText(tree, "Beta Notes");

    // Before focusing anything, first visible item has tabIndex 0
    expect(alphaRow.getAttribute("tabindex")).toBe("0");
    expect(betaRow.getAttribute("tabindex")).toBe("-1");

    // Focus Beta Notes
    fireEvent.focus(betaRow);
    expect(betaRow.getAttribute("tabindex")).toBe("0");
    expect(alphaRow.getAttribute("tabindex")).toBe("-1");

    // Filter out Beta Notes -> Alpha Notes becomes tabbable (tabIndex 0)
    await user.click(screen.getByRole("button", { name: "Search study materials" }));
    await user.type(screen.getByRole("searchbox"), "Alpha");

    const visibleAlpha = getTreeItemByText(tree, "Alpha Notes");
    expect(visibleAlpha.getAttribute("tabindex")).toBe("0");
  });
});
