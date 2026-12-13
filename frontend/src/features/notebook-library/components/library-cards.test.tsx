import { DndContext } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/shared/i18n/i18n";
import notebooksEn from "@/shared/i18n/locales/en/notebooks.json";
import { FolderCard, FolderPreview, NotebookCard, NotebookPreview } from "./library-cards";

vi.mock("../hooks/use-fitted-folder-title", () => ({
  useFittedFolderTitle: () => 29.4,
}));

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

// The notebooks namespace loads lazily; register the bundle directly so the
// first render cannot race the namespace fetch.
beforeAll(() => {
  i18n.addResourceBundle("en", "notebooks", notebooksEn, true, true);
});

describe("draft card editing", () => {
  it("auto-edits a new folder and dismisses with its placeholder name", () => {
    const onDismissEdit = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Untitled folder" }}
          notebooks={[]}
          autoEdit
          onOpen={() => {}}
          onRename={() => {}}
          onCancelEdit={() => {}}
          onDismissEdit={onDismissEdit}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    const input = screen.getByRole("textbox");
    expect(input.getAttribute("maxlength")).toBe("50");
    fireEvent.blur(input);
    expect(onDismissEdit).toHaveBeenCalledWith("Untitled folder");
  });

  it("cancels a new folder edit on Escape", () => {
    const onCancelEdit = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Untitled folder" }}
          notebooks={[]}
          autoEdit
          onOpen={() => {}}
          onRename={() => {}}
          onCancelEdit={onCancelEdit}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });

  it("auto-edits a new notebook and commits a typed title", () => {
    const onRename = vi.fn();
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={{
            id: "notebook-1",
            title: "Untitled notebook",
            description: "",
            coverUrl: null,
            folderId: null,
          }}
          autoEdit
          onRemove={() => {}}
          onOpen={onOpen}
          onRename={onRename}
          onCancelEdit={() => {}}
          onDismissEdit={() => {}}
        />
      </DndContext>,
    );
    const input = document.querySelector("input.library-notebook-title-input");
    if (!input) throw new Error("notebook title input not found");
    expect(document.querySelector(".library-inline-editable__sizer")).not.toBeNull();
    expect(input.getAttribute("maxlength")).toBe("50");
    fireEvent.change(input, { target: { value: "Ideas" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRename).toHaveBeenCalledWith("Ideas");
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe("card open guard", () => {
  it("does not open a folder while its title is being edited", () => {
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Philosophy" }}
          notebooks={[]}
          onOpen={onOpen}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    const card = screen.getByRole("button", { name: "Philosophy, 0 notebooks" });
    fireEvent.keyDown(card, { key: "F2" });
    fireEvent.doubleClick(card);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("does not open a notebook while its title is being edited", () => {
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={{
            id: "notebook-1",
            title: "Notebook",
            description: "",
            coverUrl: null,
            folderId: null,
          }}
          onRemove={() => {}}
          onOpen={onOpen}
          onRename={() => {}}
        />
      </DndContext>,
    );
    const card = screen.getByRole("button", { name: "Notebook" });
    fireEvent.keyDown(card, { key: "F2" });
    fireEvent.doubleClick(card);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("ignores a double-click right after an edit ends", () => {
    vi.useFakeTimers();
    try {
      const onOpen = vi.fn();
      renderWithProviders(
        <DndContext>
          <FolderCard
            folder={{ id: "folder-1", name: "Philosophy" }}
            notebooks={[]}
            onOpen={onOpen}
            onRename={() => {}}
            onRemove={() => {}}
          />
        </DndContext>,
      );
      const card = screen.getByRole("button", { name: "Philosophy, 0 notebooks" });
      fireEvent.keyDown(card, { key: "F2" });
      fireEvent.blur(screen.getByRole("textbox"));
      fireEvent.doubleClick(card);
      expect(onOpen).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(600);
      });
      fireEvent.doubleClick(card);
      expect(onOpen).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("still opens on double-click when not editing", () => {
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Philosophy" }}
          notebooks={[]}
          onOpen={onOpen}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.doubleClick(screen.getByRole("button", { name: "Philosophy, 0 notebooks" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("selection", () => {
  it("selects a folder on click without opening it", () => {
    const onSelect = vi.fn();
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Philosophy" }}
          notebooks={[]}
          onSelect={onSelect}
          onOpen={onOpen}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Philosophy, 0 notebooks" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("marks the selected folder card", () => {
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Philosophy" }}
          notebooks={[]}
          selected
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    expect(
      screen.getByRole("button", { name: "Philosophy, 0 notebooks" }).getAttribute("data-selected"),
    ).toBe("true");
  });

  it("selects a notebook on click without opening it", () => {
    const onSelect = vi.fn();
    const onOpen = vi.fn();
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={{
            id: "notebook-1",
            title: "Notebook",
            description: "",
            coverUrl: null,
            folderId: null,
          }}
          onSelect={onSelect}
          onRemove={() => {}}
          onOpen={onOpen}
          onRename={() => {}}
        />
      </DndContext>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Notebook" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe("card rename entry points", () => {
  const folder = { id: "folder-1", name: "Philosophy" };
  const notebook = {
    id: "notebook-1",
    title: "Notebook",
    description: "",
    coverUrl: null,
    folderId: null,
  };

  function titleDisplay(): HTMLElement {
    const title = document.querySelector<HTMLElement>("[data-library-title]");
    if (!title) throw new Error("title display not found");
    return title;
  }

  it("does not start editing when a folder title is clicked", () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={folder}
          notebooks={[]}
          onSelect={onSelect}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.click(titleDisplay());
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("does not start editing when a notebook title is clicked", () => {
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={notebook}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.click(titleDisplay());
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("starts editing a folder title with F2", () => {
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={folder}
          notebooks={[]}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Philosophy, 0 notebooks" }), {
      key: "F2",
    });
    expect(screen.getByRole("textbox").getAttribute("aria-label")).toBe("Edit folder");
  });

  it("starts editing a notebook title with F2", () => {
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={notebook}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Notebook" }), { key: "F2" });
    expect(screen.getByRole("textbox").getAttribute("aria-label")).toBe("Edit notebook");
  });

  it("starts editing from the context menu", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={notebook}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.contextMenu(screen.getByRole("button", { name: "Notebook" }));
    await user.click(await screen.findByRole("menuitem", { name: /Rename/ }));
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("returns focus to the card when an edit ends", () => {
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={notebook}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    const card = screen.getByRole("button", { name: "Notebook" });
    fireEvent.keyDown(card, { key: "F2" });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(document.activeElement).toBe(card);
  });
});

describe("card context menu", () => {
  it("deletes a notebook and no longer offers move options", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    renderWithProviders(
      <DndContext>
        <NotebookCard
          notebook={{
            id: "notebook-1",
            title: "Notebook",
            description: "",
            coverUrl: null,
            folderId: null,
          }}
          onRemove={onRemove}
          onOpen={() => {}}
          onRename={() => {}}
        />
      </DndContext>,
    );
    fireEvent.contextMenu(screen.getByRole("button", { name: "Notebook" }));
    expect(await screen.findByRole("menuitem", { name: "Delete Notebook" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /Move To/ })).toBeNull();
    await user.click(screen.getByRole("menuitem", { name: "Delete Notebook" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("no longer offers move options on a folder", async () => {
    renderWithProviders(
      <DndContext>
        <FolderCard
          folder={{ id: "folder-1", name: "Philosophy" }}
          notebooks={[]}
          onOpen={() => {}}
          onRename={() => {}}
          onRemove={() => {}}
        />
      </DndContext>,
    );
    fireEvent.contextMenu(screen.getByRole("button", { name: "Philosophy, 0 notebooks" }));
    expect(await screen.findByRole("menuitem", { name: "Remove Folder" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /Move To/ })).toBeNull();
  });
});

describe("drag preview", () => {
  it("keeps the full-size notebook and folder previews when not hovering over a folder", () => {
    renderWithProviders(
      <>
        <NotebookPreview notebook={{ title: "Ethics", coverUrl: null }} />
        <FolderPreview folder={{ id: "folder-1", name: "Philosophy" }} notebooks={[]} />
      </>,
    );
    const notebookPreview = screen.getByLabelText("Moving Ethics");
    const folderPreview = screen.getByLabelText("Moving Philosophy");
    expect(notebookPreview.className).not.toContain("library-drag-preview--over-folder");
    expect(notebookPreview.textContent).toContain("Ethics");
    expect(folderPreview.className).not.toContain("library-drag-preview--over-folder");
    expect(folderPreview.textContent).toContain("Philosophy");
  });

  it("scales down the notebook and folder previews when hovering over a folder target", () => {
    renderWithProviders(
      <>
        <NotebookPreview notebook={{ title: "Ethics", coverUrl: null }} overFolder />
        <FolderPreview folder={{ id: "folder-1", name: "Philosophy" }} notebooks={[]} overFolder />
      </>,
    );
    const notebookPreview = screen.getByLabelText("Moving Ethics");
    const folderPreview = screen.getByLabelText("Moving Philosophy");
    expect(notebookPreview.className).toContain("library-drag-preview--over-folder");
    expect(notebookPreview.textContent).toContain("Ethics");
    expect(folderPreview.className).toContain("library-drag-preview--over-folder");
    expect(folderPreview.textContent).toContain("Philosophy");
  });

  it("scales down more tightly when hovering over a breadcrumb target", () => {
    renderWithProviders(
      <>
        <NotebookPreview notebook={{ title: "Ethics", coverUrl: null }} overBreadcrumb />
        <FolderPreview folder={{ id: "folder-1", name: "Philosophy" }} notebooks={[]} overBreadcrumb />
      </>,
    );
    const notebookPreview = screen.getByLabelText("Moving Ethics");
    const folderPreview = screen.getByLabelText("Moving Philosophy");
    expect(notebookPreview.className).toContain("library-drag-preview--over-breadcrumb");
    expect(notebookPreview.className).not.toContain("library-drag-preview--over-folder");
    expect(folderPreview.className).toContain("library-drag-preview--over-breadcrumb");
    expect(folderPreview.className).not.toContain("library-drag-preview--over-folder");
  });
});

describe("notebook icons", () => {
  it.each([null, "https://example.com/cover.jpg"])(
    "renders the saved icon immediately with cover %s",
    (coverUrl) => {
      const { container } = renderWithProviders(
        <NotebookPreview notebook={{ title: "Nietzsche", icon: "Hammer", coverUrl }} />,
      );
      expect(container.querySelector("svg.lucide-hammer")).toBeTruthy();
    },
  );

  it("loads other selected icons and falls back for unknown names", async () => {
    const { container, rerender } = renderWithProviders(
      <NotebookPreview notebook={{ title: "Example", icon: "airplay", coverUrl: null }} />,
    );
    await waitFor(() => expect(container.querySelector('path[d="m12 15 5 6H7Z"]')).toBeTruthy());
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <NotebookPreview notebook={{ title: "Example", icon: "missing-icon", coverUrl: null }} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(container.querySelector("svg.lucide-notebook")).toBeTruthy());
  });
});
