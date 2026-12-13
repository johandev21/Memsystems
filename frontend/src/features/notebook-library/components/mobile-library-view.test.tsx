import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/shared/i18n/i18n";
import notebooksEn from "@/shared/i18n/locales/en/notebooks.json";
import type { LibraryNotebook } from "../model/types";
import { MobileLibraryView, type MobileLibraryViewProps } from "./mobile-library-view";

beforeAll(() => {
  i18n.addResourceBundle("en", "notebooks", notebooksEn, true, true);
});

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const mockFolder = {
  id: "folder-1",
  name: "Philosophy",
  parentId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const mockSubfolder = {
  id: "folder-2",
  name: "Ancient Philosophy",
  parentId: "folder-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const mockNotebook: LibraryNotebook = {
  id: "notebook-1",
  title: "Republic",
  description: "Plato's Republic",
  icon: "notebook",
  coverUrl: null,
  coverVariants: null,
  folderId: "folder-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const defaultProps: MobileLibraryViewProps = {
  folders: [mockFolder, mockSubfolder],
  notebooks: [mockNotebook],
  items: [
    { kind: "folder", folder: mockSubfolder },
    { kind: "notebook", notebook: mockNotebook },
  ],
  activeFolderId: "folder-1",
  sortKey: "name",
  sortOptions: [
    { value: "name", label: "Name", description: "Alphabetical" },
    { value: "updatedAt", label: "Updated", description: "Recent first" },
  ],
  onSortChange: vi.fn(),
  onOpenFolder: vi.fn(),
  onOpenNotebook: vi.fn(),
  onRenameFolder: vi.fn(),
  onRemoveFolder: vi.fn(),
  onRemoveNotebook: vi.fn(),
  onUpdateNotebook: vi.fn(),
  onCreateFolder: vi.fn(),
  onCreateNotebook: vi.fn(),
  emptyState: { title: "Empty", description: "No items" },
};

describe("MobileLibraryView", () => {
  it("renders active folder title and back button to parent", () => {
    const onOpenFolder = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onOpenFolder={onOpenFolder} />);

    // Active folder title in header
    expect(screen.getByRole("heading", { name: "Philosophy" })).toBeDefined();

    // Back button targeting library root
    const backBtn = screen.getByRole("button", { name: "Back" });
    fireEvent.click(backBtn);
    expect(onOpenFolder).toHaveBeenCalledWith(null);
  });

  it("navigates into subfolder on single tap", () => {
    const onOpenFolder = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onOpenFolder={onOpenFolder} />);

    const folderTile = screen.getByRole("button", { name: /^Ancient Philosophy/ });
    fireEvent.click(folderTile);
    expect(onOpenFolder).toHaveBeenCalledWith("folder-2");
  });

  it("navigates to notebook on single tap", () => {
    const onOpenNotebook = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onOpenNotebook={onOpenNotebook} />);

    const notebookTile = screen.getByRole("button", { name: /^Republic/ });
    fireEvent.click(notebookTile);
    expect(onOpenNotebook).toHaveBeenCalledWith("notebook-1");
  });

  it("opens action drawer and triggers rename flow with >=16px font size", async () => {
    const user = userEvent.setup();
    const onUpdateNotebook = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onUpdateNotebook={onUpdateNotebook} />);

    // Open action drawer for notebook
    const actionBtn = screen.getByRole("button", { name: "Actions for Republic" });
    await user.click(actionBtn);

    // Click rename option in drawer
    const renameBtn = await screen.findByRole("button", { name: "Rename" });
    await user.click(renameBtn);

    // Rename input should appear
    const input = await screen.findByDisplayValue("Republic");
    expect(input.className).toContain("text-base");

    await user.clear(input);
    await user.type(input, "Symposium");

    const saveBtn = screen.getByRole("button", { name: "Save" });
    await user.click(saveBtn);

    expect(onUpdateNotebook).toHaveBeenCalledWith("notebook-1", { title: "Symposium" });
  });

  it("opens folder picker sheet and moves notebook to selected folder", async () => {
    const user = userEvent.setup();
    const onUpdateNotebook = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onUpdateNotebook={onUpdateNotebook} />);

    // Open action drawer
    const actionBtn = screen.getByRole("button", { name: "Actions for Republic" });
    await user.click(actionBtn);

    // Click Move to folder
    const moveBtn = await screen.findByRole("button", { name: "Move to folder" });
    await user.click(moveBtn);

    // Folder picker drawer should show available folders
    const targetFolderBtn = await screen.findByRole("button", { name: /Ancient Philosophy/i });
    await user.click(targetFolderBtn);

    expect(onUpdateNotebook).toHaveBeenCalledWith("notebook-1", { folderId: "folder-2" });
  });

  it("opens action drawer and triggers export notebook callback", async () => {
    const user = userEvent.setup();
    const onExportNotebook = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onExportNotebook={onExportNotebook} />);

    // Open action drawer
    const actionBtn = screen.getByRole("button", { name: "Actions for Republic" });
    await user.click(actionBtn);

    // Click Export notebook
    const exportBtn = await screen.findByRole("button", { name: "Export Notebook" });
    await user.click(exportBtn);

    expect(onExportNotebook).toHaveBeenCalledWith("notebook-1", "Republic");
  });

  it("triggers creation sheet from floating action button", async () => {
    const user = userEvent.setup();
    const onCreateNotebook = vi.fn();
    renderWithProviders(<MobileLibraryView {...defaultProps} onCreateNotebook={onCreateNotebook} />);

    const fab = screen.getByRole("button", { name: "Create" });
    await user.click(fab);

    const createNotebookBtn = await screen.findByRole("button", { name: /Notebook Start a blank notebook/i });
    await user.click(createNotebookBtn);

    expect(onCreateNotebook).toHaveBeenCalled();
  });

  it("matches minimalist design specs: 16px medium title, 12px back nav, 14px spacing, unified folder colors, and notebook icon fallback", () => {
    const { container } = renderWithProviders(<MobileLibraryView {...defaultProps} />);

    // Title: 16px (text-base), medium weight (font-medium)
    const heading = screen.getByRole("heading", { name: "Philosophy" });
    expect(heading.className).toContain("text-base");
    expect(heading.className).toContain("font-medium");

    // Header keeps h1 at pt-5 with back button positioned above at top-0 left-0
    const header = heading.closest("header");
    expect(header?.className).toContain("pt-5");
    const backBtn = screen.getByRole("button", { name: "Back" });
    expect(backBtn.className).toContain("absolute");
    expect(backBtn.className).toContain("top-0");
    expect(backBtn.className).toContain("text-xs");
    const backIcon = backBtn.querySelector("svg");
    expect(backIcon?.getAttribute("class")).toContain("size-3");

    // File tree spacing: 14px (gap-3.5) between elements
    const list = screen.getByRole("list");
    expect(list.className).toContain("gap-3.5");

    // Folders: folder name, icon, and menu icon on the right use the same color
    const folderTile = container.querySelector('[data-slot="mobile-folder-tile"]');
    expect(folderTile?.className).toContain("text-text-secondary");
    const folderIcon = folderTile?.querySelector("button svg");
    expect(folderIcon?.getAttribute("class")).toContain("text-current");
    expect(folderIcon?.getAttribute("class")).toContain("size-8");
    const folderMenuBtn = screen.getByRole("button", { name: "Actions for Ancient Philosophy" });
    expect(folderMenuBtn.className).toContain("text-current");

    // Notebooks without a banner: show the lucide Notebook icon
    const notebookTile = container.querySelector('[data-slot="mobile-notebook-tile"]');
    const notebookIcon = notebookTile?.querySelector("button svg.lucide-notebook");
    expect(notebookIcon).not.toBeNull();
    expect(notebookIcon?.getAttribute("class")).toContain("size-8");
  });

  it("renders notebook banner image with 32px height and preserves aspect ratio", () => {
    const notebookWithCover: LibraryNotebook = {
      ...mockNotebook,
      id: "notebook-cover",
      coverUrl: "https://example.com/cover.jpg",
    };

    const { container } = renderWithProviders(
      <MobileLibraryView
        {...defaultProps}
        items={[{ kind: "notebook", notebook: notebookWithCover }]}
      />,
    );

    const notebookTile = container.querySelector('[data-slot="mobile-notebook-tile"]');
    const bannerContainer = notebookTile?.querySelector("button > div");
    expect(bannerContainer?.className).toContain("h-8");
    expect(bannerContainer?.className).toContain("aspect-10/7");
  });
});

